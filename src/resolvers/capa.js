import api, { route } from '@forge/api';
import { buildLineage } from '../lib/andon';

/**
 * CAPA creation. Split out of resolvers/index.js to avoid a circular import
 * with actions/index.js (resolvers imports actions; actions imports this).
 */

const adfPara = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

export async function createCapaIssue(lineage, summaryOverride) {
  const root = lineage.root;

  const body = {
    fields: {
      project: { key: root.project },
      // NOTE: issue type name is environment-specific. 'Task' exists in the
      // Forge demo site; if the create fails with a 400 naming the issue type,
      // change this to an issue type that exists in the target project (see
      // SETUP.md troubleshooting).
      issuetype: { name: 'Task' },
      summary: summaryOverride || `CAPA — ${root.summary}`.slice(0, 240),
      description: {
        type: 'doc',
        version: 1,
        content: [
          adfPara(`Corrective and preventive action raised from ${root.key} by the Andon app.`),
          adfPara(
            `Failure lineage: ${lineage.related.length} sibling signal(s) across ` +
              `${lineage.meta.programs.length} program(s) and ${lineage.meta.supplierLots.length} supplier lot(s).`
          ),
          adfPara(
            `Part revisions under review: ${lineage.meta.partRevisions.join(', ') || 'not tagged'}.`
          ),
          adfPara(
            `Prior decisions already on record: ${lineage.priorDecisions.length}. ` +
              `Review these before proposing a new corrective action.`
          ),
        ],
      },
    },
  };

  const res = await api.asUser().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`CAPA create failed (HTTP ${res.status}): ${text.slice(0, 300)}`);
  }
  const created = await res.json();

  // Link it back to the failure so the lineage stays closed.
  try {
    await api.asUser().requestJira(route`/rest/api/3/issueLink`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: { name: 'Relates' },
        inwardIssue: { key: root.key },
        outwardIssue: { key: created.key },
      }),
    });
  } catch (e) {
    // Non-fatal: the CAPA exists even if the link type isn't available.
  }

  return { key: created.key, id: created.id };
}
