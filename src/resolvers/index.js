import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import {
  buildLineage,
  computeExposureFromLineage,
  getConfig,
  setConfig,
  diagnose,
  createConfluencePage,
} from '../lib/andon';
import { seedDemoData, clearDemoData } from '../lib/seeder';
import { getLineage as getLocalLineage } from '../lib/localGraph';
import { renderAlertStorage } from './quality-alert';
import { createCapaIssue } from './capa';

const resolver = new Resolver();

/** Primary read used by the issue panel. One round-trip, the whole lineage. */
resolver.define('getLineage', async (req) => {
  const issueKey = req.context.extension.issue.key;
  const lineage = await buildLineage(issueKey);
  return { lineage, exposure: computeExposureFromLineage(lineage) };
});

resolver.define('getExposure', async (req) => {
  const { issueKey } = req.payload || {};
  const key = issueKey || req.context.extension.issue.key;
  const lineage = await buildLineage(key);
  return computeExposureFromLineage(lineage);
});

/**
 * Find the issue this user should be looking at.
 *
 * After the demo factory runs there are a dozen new issues, and the panel on any
 * *other* issue correctly shows an empty state — which reads as "the product is
 * broken" when it is not. This tells the UI where to send them instead.
 *
 * Order: this issue already has lineage -> keep it. Otherwise the newest issue
 * carrying the `field-failure` label -> that is the seeded root.
 */
resolver.define('findScenarioRoot', async (req) => {
  const here = req.context && req.context.extension && req.context.extension.issue
    ? req.context.extension.issue.key
    : null;

  if (here) {
    const local = await getLocalLineage(here);
    if (local && (local.linked || []).length) return { issueKey: here, why: 'this-issue' };
  }

  try {
    // `route` encodes exactly once; pre-encoding here causes HTTP 400.
    const jql = 'labels = "field-failure" ORDER BY created DESC';
    const res = await api
      .asUser()
      .requestJira(route`/rest/api/3/search/jql?jql=${jql}&fields=key&maxResults=1`);
    if (!res.ok) return { issueKey: null, why: 'search-failed' };
    const body = await res.json();
    const hit = (body.issues || [])[0];
    return hit ? { issueKey: hit.key, why: 'seeded-root' } : { issueKey: null, why: 'none-seeded' };
  } catch (e) {
    return { issueKey: null, why: 'search-error' };
  }
});

resolver.define('saveConfig', async (req) => setConfig(req.payload || {}));

resolver.define('diagnose', async () => diagnose());

/** Demo Factory — one click turns a judge's blank site into a real scenario. */
resolver.define('seedDemo', async () => seedDemoData());

/** Remove every issue the factory created, so a re-seed starts clean. */
resolver.define('clearDemo', async () => clearDemoData());

/**
 * Generate the quality alert page. Uses Confluence *storage* format so a
 * quality manager gets something that looks like a controlled document rather
 * than a wall of plain text.
 */
resolver.define('publishQualityAlert', async (req) => {
  const issueKey = req.context.extension.issue.key;
  const config = await getConfig();
  const lineage = await buildLineage(issueKey);
  const exposure = computeExposureFromLineage(lineage);

  const title = `Quality Alert — ${lineage.root.key}: ${lineage.root.summary}`.slice(0, 240);
  // createConfluencePage resolves the space key to a v2 space id itself and
  // falls back to any writable space if the configured one is stale.
  const page = await createConfluencePage(config.spaceKey, title, renderAlertStorage(lineage, exposure));

  return { id: page.id, title: page.title, url: page._links && page._links.webui };
});

resolver.define('createCapa', async (req) => {
  const issueKey = req.context.extension.issue.key;
  const lineage = await buildLineage(issueKey);
  return createCapaIssue(lineage, req.payload && req.payload.summary);
});

export const handler = resolver.getDefinitions();
