import api from '@forge/api';
import { getConfig, setConfig } from './andon';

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

const adf = (text) => ({
  type: 'doc',
  version: 1,
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const ISSUES = [
  {
    ref: 'root',
    summary: 'Field failure: CH-42 brake bracket cracks at 18k km — 3 vehicles, EU market',
    labels: ['part-rev:B', 'lot:L-2291', 'program:CH42', 'fm:bracket-crack', 'field-failure'],
    description:
      'Three customer vehicles in the EU market report a cracking noise from the front left brake assembly at roughly 18,000 km. Teardown shows a fatigue crack initiating at the weld toe on the mounting bracket. All three trace to the same supplier lot. Warranty value so far is modest; the open question is whether this is a lot issue or a design issue.',
  },
  {
    ref: 's1',
    summary: 'Incoming inspection: weld toe undercut on bracket batch L-2291',
    labels: ['part-rev:B', 'lot:L-2291', 'program:CH42', 'fm:bracket-crack'],
    description:
      'Incoming inspection flagged undercut at the weld toe on batch L-2291, marginally outside the drawing tolerance. Accepted under deviation DEV-0441 because the measured values sat inside the as-built envelope agreed with the supplier.',
  },
  {
    ref: 's2',
    summary: 'NVH bench test: resonance shift on front-left brake bracket, rev B',
    labels: ['part-rev:B', 'program:CH42', 'fm:bracket-crack'],
    description:
      'Bench test on revision B shows a 6 Hz downward shift in the first bending mode versus revision A. Recorded as an observation rather than a defect, because predicted fatigue life was still inside the target window.',
  },
  {
    ref: 's3',
    summary: 'Supplier NCR: weld parameter drift on line 3 at Varuna Precision',
    labels: ['lot:L-2291', 'fm:bracket-crack', 'supplier'],
    description:
      'Supplier non-conformance report raised for weld current drift on line 3 during the L-2291 production window. The supplier corrected the parameter. Containment was limited to stock still at the supplier.',
  },
  {
    ref: 's4',
    summary: 'Customer complaint: brake noise, vehicle 44-1021 (EU)',
    labels: ['part-rev:B', 'lot:L-2291', 'program:CH42', 'fm:bracket-crack'],
    description:
      'First customer complaint. Dealer diagnosed pad wear and replaced the pads. The failure recurred at 2,100 km.',
  },
  {
    ref: 's5',
    summary: 'Warranty claim cluster: front brake noise, 3 units, same region',
    labels: ['part-rev:B', 'lot:L-2291', 'program:CH42', 'fm:bracket-crack', 'warranty'],
    description:
      'Warranty system flagged three claims in the same region within six weeks. Linked here after the fact.',
  },
  {
    ref: 's6',
    summary: 'Teardown report: fatigue initiation at weld toe, bracket rev B',
    labels: ['part-rev:B', 'fm:bracket-crack', 'lab'],
    description:
      'Metallurgical teardown confirms fatigue initiation at the weld toe, with beach marks consistent with a long crack-growth period. Estimated initiation well before the first customer complaint.',
  },
  {
    ref: 'capa',
    summary: 'CAPA-118: weld toe geometry control at Varuna Precision (closed)',
    labels: ['capa', 'fm:bracket-crack', 'supplier'],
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
  const res = await api.asUser().requestJira(path, {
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
      const res = await api.asUser().requestJira(`/rest/api/3/project/${encodeURIComponent(key)}`);
      if (res.ok) {
        const p = await res.json();
        return { key: p.key };
      }
    } catch (e) {
      /* try the next candidate */
    }
  }
  const res = await api.asUser().requestJira('/rest/api/3/project/search?maxResults=1');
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
  const res = await api.asUser().requestConfluence('/wiki/rest/api/space?limit=50');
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
    `/rest/api/3/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes?maxResults=50`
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
  const config = await getConfig();
  const project = await resolveProject(config.projectKey);
  const spaceKey = await resolveSpace(config.spaceKey);
  const issueType = await resolveIssueType(project.key);

  await setConfig({ projectKey: project.key, spaceKey });

  const log = [];
  const created = {};

  // --- Confluence first: the decision records feed the panel immediately ---
  for (const page of DECISION_PAGES) {
    try {
      const res = await api.asUser().requestConfluence('/wiki/rest/api/content', {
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

  // --- Jira issues ------------------------------------------------------
  for (const spec of ISSUES) {
    try {
      const res = await jiraJson('/rest/api/3/issue', {
        fields: {
          project: ISSUE_FIELDS.project(project.key),
          issuetype: ISSUE_FIELDS.issuetype(issueType),
          summary: spec.summary,
          labels: spec.labels,
          description: adf(spec.description),
        },
      });
      created[spec.ref] = res.key;
      log.push(`Created ${res.key}: ${spec.summary.slice(0, 60)}`);
    } catch (e) {
      log.push(`Issue failed (${spec.ref}): ${e.message}`);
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

  return {
    projectKey: project.key,
    spaceKey,
    issueType,
    created,
    log,
    startHere: created.root || null,
  };
}
