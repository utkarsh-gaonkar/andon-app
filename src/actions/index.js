/**
 * Rovo actions — the same capabilities the issue panel uses, exposed as tools
 * that a Rovo agent can invoke and (via rovo:mcp) that an external MCP client
 * such as Claude or Cursor can invoke.
 *
 * All logic lives in lib/andon.js and resolvers/quality-alert.js so the panel,
 * the agent and the MCP server can never drift apart. This file is a thin
 * adapter: it takes a payload, calls the shared code, and returns prose the
 * agent can reason over (an LLM formats prose far better than raw JSON).
 */
import {
  buildLineage,
  computeExposureFromLineage,
  getConfig,
  createConfluencePage,
} from '../lib/andon';
import { renderAlertStorage } from '../resolvers/quality-alert';
import { createCapaIssue } from '../resolvers/capa';

const keyOf = (payload = {}) => payload.issueKey || payload.issue || payload.key;

// ---------------------------------------------------------------------------
// Rovo agent handlers
// ---------------------------------------------------------------------------

export const traverseLineage = async (payload) => {
  const l = await buildLineage(keyOf(payload));
  const lines = [
    `Failure lineage for ${l.root.key} — ${l.root.summary}`,
    `Status: ${l.root.status} · Priority: ${l.root.priority || 'unset'} · Component: ${(l.root.components || []).join(', ') || 'none'}`,
    `Accountable owner: ${l.accountable.owner}`,
    `Owning team: ${l.team ? l.team.name : 'not resolved'}`,
    `Part revisions: ${l.meta.partRevisions.join(', ') || 'not tagged'}`,
    `Supplier lots: ${l.meta.supplierLots.join(', ') || 'not tagged'}`,
    `Programs: ${l.meta.programs.join(', ') || 'not tagged'}`,
    `Sibling signals sharing a lot, revision or failure mode: ${l.related.length}`,
  ];
  if (l.related.length) {
    lines.push('Sibling signals:');
    for (const r of l.related.slice(0, 10)) {
      lines.push(`  - ${r.key} (${r.status}, opened ${String(r.created).slice(0, 10)}): ${r.summary}`);
    }
  }
  lines.push(`Explicitly linked issues: ${l.linked.map((x) => x.key).join(', ') || 'none'}`);
  lines.push(`Goals in Teamwork Graph: ${l.goals.map((g) => g.name).join(', ') || 'none found'}`);
  lines.push(`Prior decision records: ${l.priorDecisions.length}`);
  for (const p of l.priorDecisions) {
    lines.push(`  - [${p.kind}] ${p.title}${p.author ? ` — ${p.author}` : ''}`);
  }
  if (l.health.warnings.length) lines.push(`Warnings: ${l.health.warnings.join('; ')}`);
  return lines.join('\n');
};

export const computeExposure = async (payload) => {
  const l = await buildLineage(keyOf(payload));
  const e = computeExposureFromLineage(l);
  return [
    `Exposure for ${l.root.key}`,
    `Severity: ${e.severity.toUpperCase()}`,
    `Earliest observable signal: ${
      e.earliestSignal ? `${e.earliestSignal.key} on ${String(e.earliestSignal.created).slice(0, 10)}` : 'none'
    }`,
    `Days since first signal: ${e.latencyDays}`,
    `Total signals in lineage: ${e.totalSignals}`,
    `Estimated population: ${e.estimatedPopulation} (a proxy derived from programs times lots, not a unit count)`,
    `Part revisions at risk: ${e.partRevisions.join(', ') || 'not tagged'}`,
    `Supplier lots at risk: ${e.lots.join(', ') || 'not tagged'}`,
    '',
    'Signal timeline (day offset from earliest):',
    ...e.timeline.map((t) => `  +${t.dayOffset}d  ${t.key}${t.isRoot ? ' (root)' : ''} — ${t.summary}`),
  ].join('\n');
};

export const findPriorDecisions = async (payload) => {
  const l = await buildLineage(keyOf(payload));
  if (!l.priorDecisions.length) {
    return `No prior decision records found for ${l.root.key}. This failure mode appears to be new to the organisation — which changes the triage, because there is no settled position to defer to.`;
  }
  return [
    `Prior decisions already on record for ${l.root.key}:`,
    ...l.priorDecisions.map(
      (p) =>
        `- [${p.kind}] ${p.title}${p.author ? ` (${p.author}${p.lastModified ? `, ${String(p.lastModified).slice(0, 10)}` : ''})` : ''}`
    ),
    '',
    'Review these before proposing a new corrective action — one may already cover this failure mode.',
  ].join('\n');
};

export const draftQualityAlert = async (payload) => {
  const config = await getConfig();
  const l = await buildLineage(keyOf(payload));
  const e = computeExposureFromLineage(l);
  const title = `Quality Alert — ${l.root.key}: ${l.root.summary}`.slice(0, 240);
  // createConfluencePage resolves the space key to a v2 space id itself and
  // falls back to any writable space if the configured one is stale.
  const page = await createConfluencePage(config.spaceKey, title, renderAlertStorage(l, e));
  return `Created the quality alert page "${page.title}" in space ${page.spaceId ? 'your Confluence site' : config.spaceKey}. It contains the failure lineage, the exposure assessment, the signal timeline and ${l.priorDecisions.length} prior decision record(s) for the quality manager to review.`;
};

export const createCapa = async (payload) => {
  const l = await buildLineage(keyOf(payload));
  const created = await createCapaIssue(l, payload.summary);
  return `Created CAPA ${created.key}, linked back to ${l.root.key}. It carries the lineage context and lists ${l.priorDecisions.length} prior decision record(s) that must be checked before a new corrective action is proposed.`;
};

// ---------------------------------------------------------------------------
// rovo:mcp surfaces the same five actions as MCP tools. The manifest points
// rovo:mcp at the `action` modules, which resolve to the handlers above.
// ---------------------------------------------------------------------------
