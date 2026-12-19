import api, { route, storage } from '@forge/api';
import { getLineage as getLocalLineage } from './localGraph';

/**
 * Andon — Teamwork Graph access layer.
 *
 * All graph reads go through here so that the UI, the resolvers and the Rovo
 * actions share exactly one traversal implementation and can never drift apart.
 *
 * Design notes:
 *  - Teamwork Graph *curated queries* are used where they fit: no registration
 *    step, typed results, stable, and they need no Cypher. Anything the curated
 *    catalogue doesn't cover (issue links, label co-occurrence) falls back to
 *    Jira REST.
 *  - Every graph read is permission-filtered by Atlassian for the calling user,
 *    so a quality engineer only ever sees what they can already see.
 *  - Missing scopes fail *silently* (empty results, no error). `diagnose()`
 *    exists purely to surface that, because it is the most common way to lose a
 *    day on this platform.
 */

export const CONFIG_KEY = 'andon:config';

/**
 * Teamwork Graph is Preview and is non-functional on some sites — Atlassian's
 * own Query Builder fails on the `echo` query on the Codegeist demo site. When
 * the graph is unreachable, attempting it triggers Forge's consent loop
 * ("User consent was required again after consenting") that aborts the whole
 * request. Lineage therefore reads from Forge Storage by default.
 *
 * Set `useTeamworkGraph: true` in settings on a site where the graph works.
 */
const GRAPH_ENABLED_BY_DEFAULT = false;

const DEFAULT_CONFIG = {
  projectKey: 'CH',
  spaceKey: 'QUAL',
  partRevisionLabelPrefix: 'part-rev:',
  supplierLotLabelPrefix: 'lot:',
  programLabelPrefix: 'program:',
  failureModeLabelPrefix: 'fm:',
  // Teamwork Graph is EAP and must be allowlisted per app. The service itself
  // works (the Query Builder returns data), but a Forge app that is not on the
  // allowlist gets NEEDS_AUTHENTICATION_ERR from atlassian-token-service-key.
  // Storage is the default source until that allowlist request is granted.
  useTeamworkGraph: false,
};

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

export async function getConfig() {
  const stored = await storage.get(CONFIG_KEY);
  return { ...DEFAULT_CONFIG, ...(stored || {}) };
}

export async function setConfig(patch) {
  const next = { ...(await getConfig()), ...patch };
  await storage.set(CONFIG_KEY, next);
  return next;
}

// ---------------------------------------------------------------------------
// Teamwork Graph
// ---------------------------------------------------------------------------

/**
 * Run a curated Teamwork Graph query.
 * @returns {Promise<{ok: boolean, data?: object, errors?: any[], status?: number}>}
 */
export async function twg(query, variables = {}) {
  try {
    const res = await api.asUser().requestTeamworkGraph(query, variables);
    const json = await res.json();
    if (json.errors && json.errors.length) {
      return { ok: false, errors: json.errors, status: res.status };
    }
    return { ok: true, data: json.data };
  } catch (e) {
    const msg = String(e && e.message ? e.message : e);
    return { ok: false, authError: /NEEDS_AUTHENTICATION|401|Authentication Required/i.test(msg), errors: [{ message: msg }] };
  }
}

/** Flatten a Relay-style connection into a plain array of nodes. */
const nodes = (connection) =>
  (connection && connection.edges ? connection.edges : [])
    .map((e) => e && e.node)
    .filter(Boolean);

/** Build a user ARI for the current user from the Jira `/myself` endpoint. */
export async function currentUserAri() {
  const res = await api.asUser().requestJira(route`/rest/api/3/myself`);
  const me = await res.json();
  return `ari:cloud:identity::user/${me.accountId}`;
}

/**
 * Connectivity / scope diagnostic. Run this first when results look empty.
 * `echo` proves the transport works; the curated probes prove scopes are
 * granted. An EMPTY probe with a working transport means a missing scope.
 */
export async function diagnose() {
  const echo = await twg('query { echo(myString: "andon") }');
  const out = {
    transport: echo.ok ? 'ok' : 'failed',
    transportDetail: echo.ok ? String(echo.data.echo) : JSON.stringify(echo.errors || []).slice(0, 200),
    probes: {},
  };
  if (!echo.ok) return out;

  const userId = await currentUserAri();

  const teams = await twg(
    `query($userId: ID!) {
       atlassianUserInTeams(userId: $userId, first: 5) { edges { node { __typename } } }
     }`,
    { userId }
  );
  out.probes.teams = probeResult(teams, 'atlassianUserInTeams');

  const goals = await twg(
    `query($userId: ID!) {
       atlassianUserGoalsAndProjects(userId: $userId, first: 5) { edges { node { __typename } } }
     }`,
    { userId }
  );
  out.probes.goals = probeResult(goals, 'atlassianUserGoalsAndProjects');

  // Layer probes: Jira REST, Confluence REST, Teamwork Graph transport.
  // A 401 in one and not the others tells us exactly where the token is failing.
  out.probes.jiraRest = await probe(async () => {
    const r = await api.asUser().requestJira(route`/rest/api/3/myself`);
    if (r.status === 401) return 'AUTH 401 — your browser session likely expired; sign out and back in';
    if (!r.ok) return `HTTP ${r.status}`;
    const me = await r.json();
    return `ok (${me.displayName})`;
  });

  out.probes.confluenceRest = await probe(async () => {
    const r = await api.asUser().requestConfluence(route`/wiki/api/v2/spaces?limit=1`);
    if (r.status === 401) return 'AUTH 401 — session or consent problem';
    if (r.status === 403) return 'AUTH 403 — scope not granted (read:space:confluence)';
    if (r.status === 410) return 'HTTP 410 — v1 API removed, v2 migration required';
    if (!r.ok) return `HTTP ${r.status}`;
    return 'ok (v2)';
  });

  // A 401 from atlassian-token-service-key means the app is not on the Teamwork
  // Graph EAP allowlist. The service itself works — Atlassian's own Query Builder
  // returns data — so this is an access grant, not a broken dependency.
  out.probes.graphTransport = echo.ok
    ? 'ok'
    : echo.authError
    ? 'NOT ALLOWLISTED — the app needs Teamwork Graph EAP access'
    : 'failed';
  out.hint = 'AUTH 401 anywhere means a session or consent problem, not a code bug. Sign out of the site and back in, then retry. EMPTY with a working transport means a scope was never granted.';
  return out;
}

async function probe(fn) {
  try {
    return await fn();
  } catch (e) {
    const msg = String(e && e.message ? e.message : e);
    if (/NEEDS_AUTHENTICATION|401|Authentication Required/i.test(msg)) return 'AUTH 401 — token service refused';
    return `error: ${msg.slice(0, 120)}`;
  }
}

function probeResult(res, field) {
  if (!res.ok) return 'failed';
  return nodes(res.data[field]).length > 0 ? 'ok' : 'EMPTY — scope likely not granted';
}

// ---------------------------------------------------------------------------
// Jira
// ---------------------------------------------------------------------------

const ISSUE_FIELDS =
  'summary,description,status,priority,labels,components,issuelinks,assignee,reporter,created,updated,project,issuetype,parent,resolution';

export async function getIssue(issueKey) {
  const res = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=${ISSUE_FIELDS}`
  );
  if (!res.ok) {
    throw new Error(
      `Could not read ${issueKey} (HTTP ${res.status}). Check the key exists and that the app can read the project.`
    );
  }
  return res.json();
}

/**
 * Manufacturing metadata is encoded in labels so it stays queryable in plain
 * JQL and readable by humans:
 *   part-rev:B   lot:L-2291   program:CH42   fm:bracket-crack
 */
export function parseLineageLabels(issue) {
  const labels = (issue.fields && issue.fields.labels) || [];
  const pick = (prefix) =>
    labels.filter((l) => l && l.startsWith(prefix)).map((l) => l.slice(prefix.length));
  return {
    partRevisions: pick('part-rev:'),
    supplierLots: pick('lot:'),
    programs: pick('program:'),
    failureModes: pick('fm:'),
    // A scenario id isolates one demo run from every other one in the project.
    // Real issues never carry this.

    runs: pick('run:'),
  };
}

/** Linked issues, grouped by link type — the "what else is attached" edge. */
export function groupIssueLinks(issue) {
  const links = (issue.fields && issue.fields.issuelinks) || [];
  const out = [];
  for (const link of links) {
    const other = link.outwardIssue || link.inwardIssue;
    if (!other) continue;
    const f = other.fields || {};
    out.push({
      key: other.key,
      summary: f.summary,
      status: (f.status && f.status.name) || 'Unknown',
      type: link.type ? (link.outwardIssue ? link.type.outward : link.type.inward) : 'related',
    });
  }
  return out;
}

/**
 * Siblings: issues sharing a supplier lot, part revision or failure mode.
 * This is the flat-JQL half of the lineage — cheap, and it is what catches
 * "we have seen this before on another program".
 */
export async function findRelatedByLabels(issue, config) {
  const meta = parseLineageLabels(issue);

  const labelClauses = [
    ...meta.supplierLots.map((l) => `"${config.supplierLotLabelPrefix}${l}"`),
    ...meta.partRevisions.map((l) => `"${config.partRevisionLabelPrefix}${l}"`),
    ...meta.failureModes.map((l) => `"${config.failureModeLabelPrefix}${l}"`),
  ].filter(Boolean);

  // A seeded scenario carries a `run:<id>` label. Two runs of the demo factory
  // produce identical lot, revision and failure-mode labels, so without this
  // every re-seed doubles the sibling list. Issues created by real users have no
  // run label and are unaffected.
  const runClauses = (meta.runs || []).map((r) => `"run:${r}"`);

  if (labelClauses.length === 0) return { meta, issues: [] };

  const jql =
    `project = ${issue.fields.project.key} ` +
    `AND labels IN (${labelClauses.join(', ')}) ` +
    (runClauses.length ? `AND labels IN (${runClauses.join(', ')}) ` : '') +
    `AND key != ${issue.key} ORDER BY created ASC`;

  // Use the `route` tag: Forge rejects plain strings, and route encodes query
  // parameters exactly once (verified against @forge/api's safeUrl.js).
  const res = await api.asUser().requestJira(
    route`/rest/api/3/search/jql?jql=${jql}&fields=summary,status,created,labels,priority,issuetype,components&maxResults=50`
  );
  if (!res.ok) {
    return { meta, issues: [], error: `Sibling search failed (HTTP ${res.status})` };
  }
  const json = await res.json();
  return { meta, issues: json.issues || [] };
}

// ---------------------------------------------------------------------------
// Confluence
// ---------------------------------------------------------------------------

export async function searchConfluence(cql) {
  const res = await api.asUser().requestConfluence(
    route`/wiki/rest/api/content/search?cql=${cql}&limit=10&expand=version`
  );
  if (!res.ok) return { ok: false, status: res.status, results: [] };
  const json = await res.json();
  return { ok: true, results: json.results || [] };
}

/**
 * Prior decisions = the CAPAs, change requests and decision records already
 * written about this failure mode. This is the query that stops a quality
 * engineer re-litigating a decision that was made eighteen months ago.
 */
export async function findPriorDecisionsFor(issue, config) {
  const meta = parseLineageLabels(issue);
  const searchTerm = meta.failureModes[0] || meta.supplierLots[0] || issue.fields.summary.slice(0, 80);

  const [primary, secondary] = await Promise.all([
    searchConfluence(
      `space = "${config.spaceKey}" AND text ~ "${escapeCql(searchTerm)}" ORDER BY lastmodified DESC`
    ),
    searchConfluence(
      `space = "${config.spaceKey}" AND (title ~ "CAPA" OR title ~ "Decision" OR title ~ "Change") ORDER BY lastmodified DESC`
    ),
  ]);

  const seen = new Set();
  return [...(primary.results || []), ...(secondary.results || [])]
    .filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    })
    .slice(0, 8)
    .map((p) => ({
      id: p.id,
      title: p.title,
      url: p._links && p._links.webui,
      lastModified: p.version && p.version.when,
      author: p.version && p.version.by && p.version.by.displayName,
      kind: classifyDecision(p.title),
    }));
}

function classifyDecision(title = '') {
  const t = title.toLowerCase();
  if (t.includes('capa')) return 'CAPA — prior corrective action';
  if (t.includes('change request') || t.includes('ecr')) return 'Engineering change request';
  if (t.includes('decision')) return 'Design decision record';
  if (t.includes('spec')) return 'Specification';
  return 'Reference document';
}

const escapeCql = (s) => String(s).replace(/["\\]/g, ' ');

/**
 * Pick a Confluence space we can actually write to — via the v2 API.
 * Atlassian has been removing v1 endpoints (`/wiki/rest/api/space`,
 * `/wiki/rest/api/content`) with HTTP 410 Gone, so everything that lists or
 * writes spaces/pages goes through `/wiki/api/v2/` now.
 */
/** Translate a non-ok v2 space response into an actionable message. */
function spaceListError(status) {
  if (status === 401 || status === 403) {
    return new Error(
      `Confluence spaces HTTP ${status} — granular v2 scopes not granted yet. ` +
        `Run: forge install --upgrade -p Confluence -s one-atlas-gmly.atlassian.net -e development`
    );
  }
  if (status === 410) {
    return new Error('Confluence spaces HTTP 410 — v1 API removed; this build must use /wiki/api/v2');
  }
  return new Error(`Confluence spaces list failed (HTTP ${status})`);
}

export async function resolveWritableSpace(preferred) {
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/spaces?limit=25`);
  if (!res.ok) throw spaceListError(res.status);
  const json = await res.json();
  const spaces = json.results || [];
  const match =
    spaces.find((s) => s.key === preferred) ||
    spaces.find((s) => s.type === 'global') ||
    spaces[0];
  return match ? match.key : null;
}

/** Resolve a space key to its v2 numeric id (v2 pages require the id). */
async function resolveSpaceId(spaceKey) {
  const res = await api.asUser().requestConfluence(
    route`/wiki/api/v2/spaces?keys=${spaceKey}&limit=1`
  );
  if (res.status === 404) return null; // unknown key — caller falls back
  if (!res.ok) throw spaceListError(res.status);
  const json = await res.json();
  if (json.results && json.results[0]) return json.results[0].id;
  return null;
}

export async function createConfluencePage(spaceKey, title, storageBody) {
  // v2 identifies spaces by numeric id; resolve it first, with a live-space
  // fallback so a stale configured key still lands the page somewhere real.
  let spaceId = await resolveSpaceId(spaceKey);
  if (!spaceId) {
    const fallback = await resolveWritableSpace(null);
    if (fallback) {
      spaceKey = fallback;
      spaceId = await resolveSpaceId(spaceKey);
    }
  }
  if (!spaceId) {
    throw new Error(`No writable Confluence space found for "${spaceKey}"`);
  }
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      spaceId,
      status: 'current',
      title,
      body: { representation: 'storage', value: storageBody },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    // Duplicate title is a success from the user's point of view: the alert
    // page already exists (a second click, or a re-record). Fetch it and
    // return it as the created page instead of erroring.
    if (res.status === 400 && /already exists/i.test(text)) {
      const existing = await api.asUser().requestConfluence(
        route`/wiki/api/v2/pages?space-id=${spaceId}&title=${title}&limit=1`
      );
      if (existing.ok) {
        const json = await existing.json();
        if (json.results && json.results[0]) return json.results[0];
      }
    }
    throw new Error(`Confluence create failed (HTTP ${res.status}): ${text.slice(0, 300)}`);
  }
  return res.json();
}

// ---------------------------------------------------------------------------
// The traversal — this is the product
// ---------------------------------------------------------------------------

/**
 * Build the full failure lineage for an issue.
 *
 * The whole point: a quality engineer asks "what is affected, what was already
 * decided, who is accountable, how exposed are we" and gets one object back
 * instead of three weeks of meetings.
 */
export async function buildLineage(issueKey) {
  const config = await getConfig();
  const warnings = [];

  const issue = await getIssue(issueKey);
  let linked = groupIssueLinks(issue);
  const useGraph = config.useTeamworkGraph === true || GRAPH_ENABLED_BY_DEFAULT;

  const relatedResult = await findRelatedByLabels(issue, config);
  if (relatedResult.error) warnings.push(relatedResult.error);
  const meta = relatedResult.meta;

  // --- Teamwork Graph: goals + owning team + people -----------------------
  let goals = [];
  let team = null;
  let graphStatus = 'ok';
  let lineageSource = 'teamwork-graph';

  const goalsRes = useGraph ? await twg(
    `query($id: ID!) {
       jiraWorkItemGoals(id: $id, first: 25) {
         edges {
           node {
             __typename
             ... on AtlassianGoal { id displayName }
             ... on AtlassianProject { id displayName }
           }
         }
       }
     }`,
    { id: issue.id }
  ) : { ok: false, skipped: true };
  if (goalsRes.ok) {
    goals = nodes(goalsRes.data.jiraWorkItemGoals).map((n) => ({
      id: n.id,
      name: n.displayName || n.id,
      kind: (n.__typename || '').replace('Atlassian', ''),
    }));
  } else {
    graphStatus = useGraph ? 'degraded' : 'disabled';
  }

  // Local fallback: the demo factory writes the same edges into Forge Storage.
  const local = await getLocalLineage(issue.key);
  if (local) {
    if (!goals.length && local.goals) goals = local.goals;
    if (!team && local.team) team = { ...local.team, members: local.team.members || [] };
    lineageSource = 'storage';
  }

  // Owning team: derived from the assignee's team membership. A field failure
  // without an owner is itself a finding, so fall back to the current user.
  try {
    if (!useGraph) throw new Error('graph disabled');
    const userAri = issue.fields.assignee
      ? `ari:cloud:identity::user/${issue.fields.assignee.accountId}`
      : await currentUserAri();

    const teamsRes = await twg(
      `query($userId: ID!) {
         atlassianUserInTeams(userId: $userId, first: 5) {
           edges { node { __typename ... on AtlassianTeam { id displayName } } }
         }
       }`,
      { userId: userAri }
    );
    if (teamsRes.ok) {
      const first = nodes(teamsRes.data.atlassianUserInTeams)[0];
      if (first) team = { ari: first.id, name: first.displayName, members: [] };
    }
  } catch (e) {
    // Expected when the graph is disabled; storage supplies the team instead.
  }

  if (team) {
    const membersRes = await twg(
      `query($teamAri: ID!) {
         atlassianTeamMembers(teamAri: $teamAri, first: 25) {
           edges { node { __typename ... on AtlassianUser { id displayName } } }
         }
       }`,
      { teamAri: team.ari }
    );
    if (membersRes.ok) {
      team.members = nodes(membersRes.data.atlassianTeamMembers).map((m) => ({
        id: m.id,
        name: m.displayName || 'Unknown',
      }));
    }
  }

  let priorDecisions = [];
  try {
    priorDecisions = await findPriorDecisionsFor(issue, config);
  } catch (e) {
    warnings.push('Prior decision search failed');
  }

  // Local fallback for the two remaining edges.
  if (local) {
    if (!linked.length && local.linked) {
      linked = local.linked.map((k) => ({ key: k, summary: '', status: 'Linked', type: 'relates to' }));
    }
    if (!priorDecisions.length && local.decisions) priorDecisions = local.decisions;
  }

  return {
    root: {
      id: issue.id,
      key: issue.key,
      summary: issue.fields.summary,
      status: issue.fields.status && issue.fields.status.name,
      statusCategory:
        issue.fields.status &&
        issue.fields.status.statusCategory &&
        issue.fields.status.statusCategory.key,
      priority: issue.fields.priority && issue.fields.priority.name,
      type: issue.fields.issuetype && issue.fields.issuetype.name,
      created: issue.fields.created,
      updated: issue.fields.updated,
      assignee: issue.fields.assignee && issue.fields.assignee.displayName,
      reporter: issue.fields.reporter && issue.fields.reporter.displayName,
      project: issue.fields.project && issue.fields.project.key,
      components: (issue.fields.components || []).map((c) => c.name),
      labels: issue.fields.labels || [],
    },
    meta,
    related: relatedResult.issues.map((i) => ({
      key: i.key,
      summary: i.fields.summary,
      status: i.fields.status && i.fields.status.name,
      // Report the date the defect became observable, not the date the ticket
      // was filed. The sibling table and the exposure timeline must agree, or
      // the panel shows two different dates for the same signal.
      created: observableDate(i.fields.labels, i.fields.created),
      labels: i.fields.labels || [],
    })),
    linked,
    goals,
    team,
    accountable: {
      owner: (issue.fields.assignee && issue.fields.assignee.displayName) || 'Unassigned',
      decider: priorDecisions.length ? priorDecisions[0].author : null,
    },
    priorDecisions,
    health: { graphStatus, source: lineageSource, warnings },
    source: lineageSource,
  };
}

/**
 * Exposure engine.
 *
 * The insight the app sells: the earliest *observable* signal is usually well
 * before the issue that finally got acted on. That gap is the latency that
 * costs a quality organisation money, and it is completely invisible in a flat
 * backlog.
 */
/**
 * When did this signal become observable in the field?
 *
 * This is the question the product exists to answer, and Jira's `created` field
 * is the wrong input: a ticket can be filed months after the first symptom, and
 * a seeded ticket is filed today regardless of when the failure actually
 * happened. Using `created` would report zero latency on every fresh install,
 * which both understates real-world exposure and makes the demo meaningless.
 *
 * Priority: explicit `first-observed:YYYY-MM-DD` label, then `created`.
 */
export function hasObservationLabel(labels) {
  return (labels || []).some((l) => /^first-observed:/i.test(String(l)));
}

export function observableDate(labels, created) {
  const raw = (labels || []).find((l) => /^first-observed:/i.test(String(l)));
  if (raw) {
    const iso = String(raw).split(':').slice(1).join(':');
    const d = new Date(iso);
    // Require a real ISO date. A malformed label (for example an unresolved
    // seeder placeholder) is treated as absent rather than falling through to
    // the creation date, which would report a latency the data cannot support.
    if (/^\d{4}-\d{2}-\d{2}/.test(iso) && !Number.isNaN(d.getTime())) return d.toISOString();
    return null;
  }
  return created || null;
}

export function computeExposureFromLineage(lineage) {
  const signals = [
    {
      key: lineage.root.key,
      created: observableDate(lineage.root.labels, lineage.root.created),
      observed: hasObservationLabel(lineage.root.labels),
      summary: lineage.root.summary,
      isRoot: true,
    },
    ...lineage.related.map((r) => ({
      key: r.key,
      created: observableDate(r.labels, r.created),
      observed: hasObservationLabel(r.labels),
      summary: r.summary,
      isRoot: false,
    })),
  ]
    .filter((s) => s.created)
    .sort((a, b) => new Date(a.created) - new Date(b.created));

  const earliest = signals[0] || null;
  const latencyDays = earliest ? Math.round((Date.now() - new Date(earliest.created)) / 86400000) : 0;
  const rootAgeDays = lineage.root.created
    ? Math.round((Date.now() - new Date(lineage.root.created)) / 86400000)
    : 0;

  const programCount = Math.max(lineage.meta.programs.length, 1);
  const lotCount = Math.max(lineage.meta.supplierLots.length, 1);

  const severity =
    latencyDays > 60 ? 'critical' : latencyDays > 30 ? 'high' : latencyDays > 14 ? 'medium' : 'low';

  // Report where the dates came from so the figure is never presented as
  // something it is not.
  const datedExplicitly = signals.filter((s) => s.observed).length;
  const dateBasis =
    datedExplicitly === signals.length
      ? 'field-observation dates'
      : datedExplicitly === 0
      ? 'issue creation dates'
      : 'mixed (some field-observation dates, some creation dates)';

  return {
    earliestSignal: earliest,
    totalSignals: signals.length,
    latencyDays,
    dateBasis,
    datedExplicitly,
    rootAgeDays,
    programs: lineage.meta.programs,
    lots: lineage.meta.supplierLots,
    partRevisions: lineage.meta.partRevisions,
    // Presented as an estimate, because that is what it is.
    estimatedPopulation: `${programCount} program(s) × ${lotCount} lot(s)`,
    severity,
    timeline: signals.map((s) => ({
      key: s.key,
      summary: s.summary,
      created: s.created,
      isRoot: s.isRoot,
      dayOffset: Math.round((new Date(s.created) - new Date(earliest.created)) / 86400000),
    })),
  };
}
