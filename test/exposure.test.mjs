/**
 * Unit test for the exposure engine — the actual value proposition.
 * Runs the real lib/andon.js against a mocked @forge/api so we can prove the
 * latency math without a live site.
 */
import { computeExposureFromLineage, parseLineageLabels, groupIssueLinks, findRelatedByLabels, observableDate } from './build/lib.mjs';

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

// The seeded scenario: the same failure mode was visible for months before the
// root issue — the whole reason the app exists.
const lineage = {
  root: { key: 'CH-1042', created: daysAgo(20), summary: 'Field failure: bracket cracks' },
  related: [
    { key: 'CH-1001', created: daysAgo(180), summary: 'Incoming inspection: weld undercut' },
    { key: 'CH-1008', created: daysAgo(150), summary: 'NVH bench: resonance shift' },
    { key: 'CH-1019', created: daysAgo(95), summary: 'Supplier NCR: weld drift' },
    { key: 'CH-1031', created: daysAgo(44), summary: 'Customer complaint' },
  ],
  meta: { partRevisions: ['B'], supplierLots: ['L-2291'], programs: ['CH42'], failureModes: ['bracket-crack'] },
  linked: [],
  goals: [],
  team: null,
  accountable: { owner: 'Q. Engineer', decider: null },
  priorDecisions: [],
  health: { graphStatus: 'ok', warnings: [] },
};

let pass = 0, fail = 0;
const check = (name, actual, expected) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'OK  ' : 'FAIL'}  ${name}${ok ? '' : `\n        expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`);
  ok ? pass++ : fail++;
};

const e = computeExposureFromLineage(lineage);

check('earliest signal is the oldest sibling', e.earliestSignal.key, 'CH-1001');
check('latency counts from earliest signal', Math.abs(e.latencyDays - 180) <= 1, true);
check('total signals includes root', e.totalSignals, 5);
check('severity is critical past 60 days', e.severity, 'critical');
check('timeline sorted ascending, offsets from earliest', e.timeline.map((t) => t.dayOffset), [0, 30, 85, 136, 160]);
check('root flagged correctly', e.timeline.filter((t) => t.isRoot).map((t) => t.key), ['CH-1042']);
check('population proxy from programs x lots', e.estimatedPopulation, '1 program(s) × 1 lot(s)');

// Label parsing
const labels = parseLineageLabels({ fields: { labels: ['part-rev:B', 'lot:L-2291', 'program:CH42', 'fm:crack', 'other'] } });
check('parses part revisions', labels.partRevisions, ['B']);
check('parses supplier lots', labels.supplierLots, ['L-2291']);
check('parses programs', labels.programs, ['CH42']);
check('parses failure modes', labels.failureModes, ['crack']);

// Link grouping handles both directions
const links = groupIssueLinks({ fields: { issuelinks: [
  { type: { name: 'Relates', outward: 'relates to', inward: 'is related to' }, outwardIssue: { key: 'CH-2', fields: { summary: 'B', status: { name: 'Open' } } } },
  { type: { name: 'Relates', outward: 'relates to', inward: 'is related to' }, inwardIssue: { key: 'CH-3', fields: { summary: 'C', status: { name: 'Done' } } } },
] } });
check('handles outward and inward links', links.map((l) => l.key), ['CH-2', 'CH-3']);

// Empty lineage must not throw
const empty = computeExposureFromLineage({ ...lineage, related: [], root: { ...lineage.root, created: null } });
check('empty lineage degrades safely', empty.totalSignals, 0);
check('empty lineage has zero latency', empty.latencyDays, 0);



// --- Observable-date handling --------------------------------------------
// Regression guard: the exposure engine must not be driven by Jira's `created`
// field, which reports zero latency on any freshly seeded site. The demo
// factory writes `first-observed:YYYY-MM-DD` labels instead.
const dated = (key, days, root = false) => ({
  key,
  summary: key,
  created: new Date().toISOString(),
  labels: [`first-observed:${new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)}`],
});

const chronological = {
  root: dated('ROOT', 92, true),
  related: [dated('A', 74), dated('B', 187), dated('C', 61)],
  meta: { programs: ['CH42'], supplierLots: ['L-2291'], partRevisions: ['B'] },
};

const ledger = {
  root: { key: 'ROOT', summary: 'ROOT', created: new Date().toISOString(), labels: ['field-failure'] },
  related: [{ key: 'A', summary: 'A', created: new Date().toISOString(), labels: [] }],
  meta: { programs: ['CH'], supplierLots: ['L'], partRevisions: [] },
};

check('first-observed labels drive latency', computeExposureFromLineage(chronological).latencyDays >= 187, true);
check('earliest signal is the oldest observation', computeExposureFromLineage(chronological).earliestSignal.key, 'B');
check('date basis reports field observations', computeExposureFromLineage(chronological).dateBasis, 'field-observation dates');
check('severity is critical past 60 days of exposure', computeExposureFromLineage(chronological).severity, 'critical');
check('timeline offsets ascend from the earliest', (() => {
  const t = computeExposureFromLineage(chronological).timeline;
  return t[0].dayOffset === 0 && t.every((x, i) => i === 0 || x.dayOffset >= t[i - 1].dayOffset);
})(), true);
check('without labels latency is zero, not fabricated', computeExposureFromLineage(ledger).latencyDays, 0);
check('without labels the basis says creation dates', computeExposureFromLineage(ledger).dateBasis, 'issue creation dates');
check(
  'a malformed first-observed label is ignored, not treated as a creation date',
  computeExposureFromLineage({
    root: { key: 'R', summary: 'R', created: new Date().toISOString(), labels: ['first-observed:{{D187}}'] },
    related: [],
    meta: { programs: ['P'], supplierLots: ['L'], partRevisions: [] },
  }).totalSignals,
  0
);
check(
  'parses a scenario run id',
  parseLineageLabels({ fields: { labels: ['fm:bracket-crack', 'run:ab12cd'] } }).runs,
  ['ab12cd']
);
check(
  'issues without a run label parse as an empty run list',
  parseLineageLabels({ fields: { labels: ['fm:bracket-crack', 'lot:L-1'] } }).runs,
  []
);
check(
  'a sibling with a first-observed label reports the observation date, not creation',
  (() => {
    const iso = observableDate(['first-observed:2026-06-07'], '2026-12-11T09:00:00.000Z');
    return iso.slice(0, 10);
  })(),
  '2026-06-07'
);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
