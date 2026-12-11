import { storage } from '@forge/api';

/**
 * Local lineage store.
 *
 * Teamwork Graph is unavailable on some sites (including, at time of writing,
 * the Codegeist demo site where Atlassian's own Query Builder fails on `echo`).
 * Rather than block the product on a Preview service, lineage is read through a
 * provider abstraction with two backends:
 *
 *   - Teamwork Graph, when the site supports it
 *   - this Forge Storage store, populated by the demo factory
 *
 * The UI and the exposure engine are identical either way. `health.source`
 * reports which one answered, so nothing here pretends to be something it isn't.
 */

const KEY = (issueKey) => `andon:lineage:${issueKey}`;

/**
 * @typedef {object} LocalLineage
 * @property {string[]} linked            issue keys explicitly related
 * @property {Array<{id:string,name:string,kind:string}>} goals
 * @property {{name:string,members:Array<{id:string,name:string}>}|null} team
 * @property {Array<{title:string,kind:string,author?:string}>} decisions
 */

/** Persist one issue's lineage edges. */
export async function putLineage(issueKey, data) {
  await storage.set(KEY(issueKey), { ...data, seededAt: new Date().toISOString() });
  return data;
}

/** Read one issue's lineage edges, or null if the factory never ran. */
export async function getLineage(issueKey) {
  try {
    return (await storage.get(KEY(issueKey))) || null;
  } catch (e) {
    return null;
  }
}

export async function clearAll(issueKeys) {
  await Promise.all(issueKeys.map((k) => storage.delete(KEY(k)).catch(() => {})));
}
