/**
 * Unit test for the exposure engine — the actual value proposition.
 * Runs the real lib/andon.js against a mocked @forge/api so we can prove the
 * latency math without a live site.
 */
import { computeExposureFromLineage, parseLineageLabels, groupIssueLinks, findRelatedByLabels } from './build/lib.mjs';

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

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
