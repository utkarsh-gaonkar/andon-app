import Resolver from '@forge/resolver';
import {
  buildLineage,
  computeExposureFromLineage,
  getConfig,
  setConfig,
  diagnose,
  createConfluencePage,
} from '../lib/andon';
import { seedDemoData } from '../lib/seeder';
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

resolver.define('getConfig', async () => getConfig());

resolver.define('saveConfig', async (req) => setConfig(req.payload || {}));

resolver.define('diagnose', async () => diagnose());

/** Demo Factory — one click turns a judge's blank site into a real scenario. */
resolver.define('seedDemo', async () => seedDemoData());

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
  const page = await createConfluencePage(
    config.spaceKey,
    title,
    renderAlertStorage(lineage, exposure)
  );

  return { id: page.id, title: page.title, url: page._links && page._links.webui };
});

resolver.define('createCapa', async (req) => {
  const issueKey = req.context.extension.issue.key;
  const lineage = await buildLineage(issueKey);
  return createCapaIssue(lineage, req.payload && req.payload.summary);
});

export const handler = resolver.getDefinitions();
