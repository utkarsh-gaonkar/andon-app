import api, { route, assumeTrustedRoute } from '@forge/api';
import { getConfig, setConfig } from './andon';
import { putLineage } from './localGraph';

/**
 * Demo Factory.
 *
 * The most important thing in this app for judging. A judge installs into a
 * blank site with no data and no idea what to click. This builds a realistic
 * automotive field-failure scenario in about a minute, so the product is
 * visible immediately instead of on an empty screen.
 *
 * Scenario: a brake bracket cracking in the field, where the same failure mode
 * was already visible four times before anyone connected the dots. That gap is
 * the whole point of the app.
 */

const ISSUE_FIELDS = {
  project: (key) => ({ key }),
  issuetype: (name) => ({ name }),
};

/**
 * Demo chronology.
 *
 * Every issue the factory creates would otherwise carry today's timestamp, so
 * exposure would compute as zero days and the product's core claim would be
 * invisible. These labels carry the date each defect became *observable in the
 * field*, which is the input the latency metric actually needs. They are also
 * the honest model: a ticket is filed long after the first symptom.
 */
const daysAgo = (n) => {
  const d = new Date(Date.now() - n * 86400000);
  return d.toISOString().slice(0, 10);
};

const resolveDates = (labels) =>
  labels.map((l) => l.replace(/\{\{D(\d+)\}\}/g, (_, n) => daysAgo(Number(n))));

const stripHtml = (html) =>
  String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const adf = (text) => ({
  type: 'doc',
  version: 1,
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const ISSUES = [
  {
    ref: 'root',
    summary: 'Field failure: CH-42 brake bracket cracks at 18k km — 3 vehicles, EU market',
    labels: ['part-rev:B', 'lot:L-2291', 'program:CH42', 'fm:bracket-crack', 'field-failure', 'first-observed:{{D92}}'],
    description:
      'Three customer vehicles in the EU market report a cracking noise from the front left brake assembly at roughly 18,000 km. Teardown shows a fatigue crack initiating at the weld toe on the mounting bracket. All three trace to the same supplier lot. Warranty value so far is modest; the open question is whether this is a lot issue or a design issue.',
  },
  {
    ref: 's1',
    summary: 'Incoming inspection: weld toe undercut on bracket batch L-2291',
    labels: ['part-rev:B', 'lot:L-2291', 'program:CH42', 'fm:bracket-crack', 'first-observed:{{D74}}'],
    description:
      'Incoming inspection flagged undercut at the weld toe on batch L-2291, marginally outside the drawing tolerance. Accepted under deviation DEV-0441 because the measured values sat inside the as-built envelope agreed with the supplier.',
  },
  {
    ref: 's2',
    summary: 'NVH bench test: resonance shift on front-left brake bracket, rev B',
    labels: ['part-rev:B', 'program:CH42', 'fm:bracket-crack', 'first-observed:{{D187}}'],
    description:
      'Bench test on revision B shows a 6 Hz downward shift in the first bending mode versus revision A. Recorded as an observation rather than a defect, because predicted fatigue life was still inside the target window.',
  },
  {
    ref: 's3',
    summary: 'Supplier NCR: weld parameter drift on line 3 at Varuna Precision',
    labels: ['lot:L-2291', 'fm:bracket-crack', 'supplier', 'first-observed:{{D131}}'],
    description:
      'Supplier non-conformance report raised for weld current drift on line 3 during the L-2291 production window. The supplier corrected the parameter. Containment was limited to stock still at the supplier.',
  },
  {
    ref: 's4',
    summary: 'Customer complaint: brake noise, vehicle 44-1021 (EU)',
    labels: ['part-rev:B', 'lot:L-2291', 'program:CH42', 'fm:bracket-crack', 'first-observed:{{D61}}'],
    description:
      'First customer complaint. Dealer diagnosed pad wear and replaced the pads. The failure recurred at 2,100 km.',
  },
  {
    ref: 's5',
    summary: 'Warranty claim cluster: front brake noise, 3 units, same region',
    labels: ['part-rev:B', 'lot:L-2291', 'program:CH42', 'fm:bracket-crack', 'warranty', 'first-observed:{{D46}}'],
    description:
      'Warranty system flagged three claims in the same region within six weeks. Linked here after the fact.',
  },
  {
    ref: 's6',
    summary: 'Teardown report: fatigue initiation at weld toe, bracket rev B',
    labels: ['part-rev:B', 'fm:bracket-crack', 'lab', 'first-observed:{{D21}}'],
    description:
      'Metallurgical teardown confirms fatigue initiation at the weld toe, with beach marks consistent with a long crack-growth period. Estimated initiation well before the first customer complaint.',
  },
  {
    ref: 'capa',
    summary: 'CAPA-118: weld toe geometry control at Varuna Precision (closed)',
    labels: ['capa', 'fm:bracket-crack', 'supplier', 'first-observed:{{D168}}'],
    description:
      'Prior corrective action from the CH-31 program addressing weld toe undercut at the same supplier. Closed after SPC introduction. Scope was explicitly limited to CH-31 and does not extend to CH-42.',
  },
];

const DECISION_PAGES = [
  {
    title: 'Design Decision Record — CH-42 brake bracket revision B (weld toe relaxation)',
    body: `<p><strong>Status:</strong> Approved</p>
<p>Revision B relaxes the weld toe geometry tolerance to reduce cycle time at the supplier. Fatigue analysis (report FA-2291) predicted a first bending mode shift of approximately 6 Hz, with fatigue life still inside the 200,000 km target.</p>
<p><strong>The decision:</strong> accept the relaxed tolerance for revision B, on the condition that the NVH bench observation is monitored in the field.</p>
<p><strong>Follow-up agreed:</strong> review field data at 12 months.</p>
<p>The follow-up review was never scheduled.</p>`,
  },
  {
    title: 'CAPA-118 — Weld toe geometry control at Varuna Precision',
    body: `<p><strong>Status:</strong> Closed</p>
<p>Root cause: weld current drift on line 3 producing toe undercut outside drawing tolerance.</p>
<p>Corrective action: SPC on weld current with automatic hold. Containment limited to the supplier's own stock.</p>
<p>This CAPA was raised against the CH-31 program. Its scope does not extend to CH-42.</p>`,
  },
  {
    title: 'Quality spec QS-441 — Brake bracket acceptance criteria',
    body: `<p>Acceptance criteria for front brake brackets, including weld toe geometry, dye penetrant inspection frequency and batch traceability.</p>
<p>Note: undercut of up to 0.3 mm is acceptable under deviation, subject to engineering sign-off.</p>`,
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const jiraJson = async (path, body) => {
  // `path` is built at runtime, so it cannot be a `route` template literal.
  // assumeTrustedRoute is Forge's supported wrapper for that case.
  const res = await api.asUser().requestJira(assumeTrustedRoute(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${path} → HTTP ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
};

/** Pick a project we can actually write to, falling back to the first visible one. */
async function resolveProject(preferred) {
  for (const key of [preferred, 'CH', 'QUAL', 'QMS', 'TEST', 'KAN', 'DEMO'].filter(Boolean)) {
    try {
      const res = await api.asUser().requestJira(route`/rest/api/3/project/${key}`);
      if (res.ok) {
        const p = await res.json();
        return { key: p.key };
      }
    } catch (e) {
      /* try the next candidate */
    }
  }
  const res = await api.asUser().requestJira(route`/rest/api/3/project/search?maxResults=1`);
  if (res.ok) {
    const json = await res.json();
    const first = (json.values || [])[0];
    if (first) return { key: first.key };
  }
  throw new Error(
    'No Jira project available to seed into. Create a project first (or load the Forge demo site data), then run the demo factory again.'
  );
}

/** Pick a Confluence space we can write to. */
async function resolveSpace(preferred) {
  const res = await api.asUser().requestConfluence(route`/wiki/rest/api/space?limit=50`);
  if (res.ok) {
    const json = await res.json();
    const spaces = json.results || [];
    const match =
      spaces.find((s) => s.key === preferred) ||
      spaces.find((s) => s.type === 'global') ||
      spaces[0];
    if (match) return match.key;
  }
  throw new Error('No Confluence space available to seed into.');
}

/** Find an issue type we are allowed to create in this project. */
async function resolveIssueType(projectKey) {
  const res = await api.asUser().requestJira(
    route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes?maxResults=50`
  );
  if (res.ok) {
    const json = await res.json();
    const types = json.issueTypes || json.values || [];
    for (const name of ['Task', 'Bug', 'Story', 'Issue']) {
      const found = types.find((t) => t.name === name && !t.subtask);
      if (found) return found.name;
    }
    const firstNotSub = types.find((t) => !t.subtask);
    if (firstNotSub) return firstNotSub.name;
  }
  return 'Task';
}

// ---------------------------------------------------------------------------
// Seed
// ---------------------------------------------------------------------------

export async function seedDemoData() {
  const errors = [];
  const step = async (label, fn) => {
    try {
      return await fn();
    } catch (e) {
      const msg = String(e && e.message ? e.message : e);
      // Translate Forge's least helpful error into something actionable.
      const friendly = /consent was required again/i.test(msg)
        ? 'Atlassian asked for consent again mid-request. Sign out of the site, sign back in, and retry.'
        : /NEEDS_AUTHENTICATION|401/i.test(msg)
        ? 'Authentication failed. Sign out and back in, then retry.'
        : msg.slice(0, 300);
      errors.push(`${label}: ${friendly}`);
      return null;
    }
  };

  const config = await getConfig();
  const project = await step('Resolve Jira project', () => resolveProject(config.projectKey));
  if (!project) return { ok: false, errors, log: [], created: {}, startHere: null };

  const issueType = (await step('Resolve issue type', () => resolveIssueType(project.key))) || 'Task';

  // Confluence is optional. If it is unreachable, decision records are created
  // as Jira issues instead so the Decisions tab still populates.
  const spaceKey = await step('Resolve Confluence space', () => resolveSpace(config.spaceKey));

  await setConfig({ projectKey: project.key, spaceKey: spaceKey || config.spaceKey });

  const log = [];
  const created = {};

  // Every issue in this run shares a scenario id, so siblings from a previous
  // run of the factory cannot leak into this one's lineage.
  const runId = Math.random().toString(36).slice(2, 8);
  log.push(`Scenario id: ${runId}`);

  // --- Confluence first (when available): the decision records feed the panel ---
  for (const page of spaceKey ? DECISION_PAGES : []) {
    try {
      const res = await api.asUser().requestConfluence(route`/wiki/rest/api/content`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          type: 'page',
          title: page.title,
          space: { key: spaceKey },
          body: { storage: { value: page.body, representation: 'storage' } },
        }),
      });
      if (res.ok) {
        const p = await res.json();
        log.push(`Created page: ${p.title}`);
      } else {
        log.push(`Page skipped (may already exist): ${page.title}`);
      }
    } catch (e) {
      log.push(`Page failed: ${page.title} — ${e.message}`);
    }
  }

  // --- Fallback decision records as Jira issues -------------------------
  if (!spaceKey) {
    for (const page of DECISION_PAGES) {
      const r = await step(`Decision record as issue: ${page.title.slice(0, 40)}`, async () => {
        const res = await jiraJson('/rest/api/3/issue', {
          fields: {
            project: ISSUE_FIELDS.project(project.key),
            issuetype: ISSUE_FIELDS.issuetype(issueType),
            summary: page.title.slice(0, 240),
            labels: ['decision-record'],
            description: adf(stripHtml(page.body).slice(0, 3000)),
          },
        });
        return res.key;
      });
      if (r) log.push(`Created decision record issue ${r}`);
    }
  }

  // --- Jira issues ------------------------------------------------------
  for (const spec of ISSUES) {
    try {
      const res = await jiraJson('/rest/api/3/issue', {
        fields: {
          project: ISSUE_FIELDS.project(project.key),
          issuetype: ISSUE_FIELDS.issuetype(issueType),
          summary: spec.summary,
          labels: resolveDates([...spec.labels, `run:${runId}`]),
          description: adf(spec.description),
        },
      });
      created[spec.ref] = res.key;
      log.push(`Created ${res.key}: ${spec.summary.slice(0, 60)}`);
    } catch (e) {
      errors.push(`Issue ${spec.ref}: ${String(e.message).slice(0, 200)}`);
    }
  }

  // --- Wire the root failure to its siblings ----------------------------
  if (created.root) {
    for (const ref of ['s1', 's2', 's3', 's4', 's5', 's6', 'capa']) {
      if (!created[ref]) continue;
      try {
        await jiraJson('/rest/api/3/issueLink', {
          type: { name: 'Relates' },
          inwardIssue: { key: created.root },
          outwardIssue: { key: created[ref] },
        });
      } catch (e) {
        log.push(`Link failed ${created.root} → ${created[ref]}: ${e.message}`);
      }
    }
  }

  // --- Persist lineage edges to Forge Storage ---------------------------
  // Teamwork Graph is not available on every site (Atlassian's own Query
  // Builder fails on `echo` on the Codegeist demo site). Writing the same
  // traversal into Storage means the product works either way.
  const GOALS = [
    { id: 'goal-zero-field-failure', name: 'Zero uncontained field failures FY27', kind: 'Goal' },
    { id: 'goal-warranty-cost', name: 'Reduce warranty cost per unit 15%', kind: 'Goal' },
  ];
  const TEAM = {
    name: 'Chassis Quality Engineering',
    members: [
      { id: 'u1', name: 'Priya Deshmukh' },
      { id: 'u2', name: 'Rahul Iyer' },
      { id: 'u3', name: 'Anita Kulkarni' },
    ],
  };
  const DECISIONS = [
    { title: 'Design Decision Record — CH-42 brake bracket revision B (weld toe relaxation)', kind: 'Design decision record', author: 'M. Fischer' },
    { title: 'CAPA-118 — Weld toe geometry control at Varuna Precision', kind: 'CAPA — prior corrective action', author: 'S. Bhatt' },
    { title: 'Quality spec QS-441 — Brake bracket acceptance criteria', kind: 'Specification', author: 'P. Deshmukh' },
  ];

  const rootKey = created.root;
  const siblingKeys = ['s1', 's2', 's3', 's4', 's5', 's6', 'capa']
    .map((r) => created[r])
    .filter(Boolean);

  if (rootKey) {
    // The root failure sees every sibling, both goals, the owning team and all
    // three decision records.
    await putLineage(rootKey, {
      linked: siblingKeys,
      goals: GOALS,
      team: TEAM,
      decisions: DECISIONS,
    });
    log.push(`Lineage written to storage for ${rootKey} (${siblingKeys.length} linked)`);

    // Each sibling sees the root, for a coherent two-way traversal.
    for (const k of siblingKeys) {
      await putLineage(k, {
        linked: [rootKey],
        goals: GOALS,
        team: TEAM,
        decisions: DECISIONS.filter((d) => d.kind !== 'Specification'),
      });
    }
  }

  return {
    ok: Boolean(rootKey),
    projectKey: project.key,
    spaceKey: spaceKey || null,
    confluenceAvailable: Boolean(spaceKey),
    issueType,
    created,
    log,
    errors,
    startHere: rootKey || null,
    lineageStored: siblingKeys.length + (rootKey ? 1 : 0),
  };
}

/**
 * Remove every issue this factory has ever created.
 *
 * Seeding repeatedly leaves a second copy of every label in the project, which
 * inflates sibling counts and mixes date bases. Judges get a fresh site so they
 * never hit this, but it is the difference between a clean demo and one that
 * reports 32 signals when the scenario has 8.
 *
 * Deletes (not just abandons) so a re-seed starts genuinely clean.
 */
export async function clearDemoData() {
  const errors = [];
  let deleted = 0;

  // Forge functions are killed at 25s. Deleting serially blows that budget, so
  // this deletes in concurrent batches, stops before the deadline, and reports
  // how many remain. The UI calls it repeatedly until nothing is left.
  const DEADLINE_MS = 15000;
  const BATCH = 8;
  const started = Date.now();

  try {
    const config = await getConfig();
    const project = config.projectKey || 'CLSD';

    // Do NOT encodeURIComponent here: `route` encodes query parameters exactly
    // once. Pre-encoding turns " into %2522 and JQL answers 400.
    const jql =
      `project = ${project} AND (labels IN ("field-failure","decision-record") ` +
      `OR labels IN ("fm:bracket-crack")) ORDER BY created ASC`;

    const res = await api
      .asUser()
      .requestJira(route`/rest/api/3/search/jql?jql=${jql}&fields=key&maxResults=100`);
    if (!res.ok) return { ok: false, deleted: 0, remaining: null, errors: [`Search failed (HTTP ${res.status})`] };

    const body = await res.json();
    const keys = (body.issues || []).map((i) => i.key);

    for (let i = 0; i < keys.length; i += BATCH) {
      if (Date.now() - started > DEADLINE_MS) break;
      const slice = keys.slice(i, i + BATCH);
      await Promise.all(
        slice.map(async (key) => {
          try {
            const del = await api
              .asUser()
              .requestJira(route`/rest/api/3/issue/${key}`, { method: 'DELETE' });
            if (del.ok || del.status === 404) deleted++;
            else errors.push(`${key}: HTTP ${del.status}`);
          } catch (e) {
            errors.push(`${key}: ${String(e.message).slice(0, 100)}`);
          }
        })
      );
    }

    const remaining = Math.max(keys.length - deleted, 0);
    return { ok: remaining === 0 && errors.length === 0, deleted, remaining, errors: errors.slice(0, 5) };
  } catch (e) {
    return { ok: false, deleted, remaining: null, errors: [String(e.message).slice(0, 200)] };
  }
}
