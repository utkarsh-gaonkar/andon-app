# Privacy Policy — Andon (Forge app)

_Last updated: December 2026_

## Summary

Andon runs entirely on **Atlassian Forge**. It has **no external servers**: no data ever
leaves the Atlassian ecosystem, and nothing is sent to the developer or to any third party.

## What the app accesses

All access uses Forge APIs with the **permissions of the person using it** (`api.asUser()`),
limited to the scopes declared in `manifest.yml`:

- **Jira** — issue keys, titles, labels, links and fields needed to build the failure
  lineage; creates issues when you use the CAPA action.
- **Confluence** — reads prior decision records; writes a quality-alert page when you
  ask for one.
- **Teamwork Graph / Rovo** (when enabled on your site) — goals, owning team and team
  member display names, so the panel can show who is accountable.

## What the app stores

In **Forge Storage**, scoped to your site's installation of the app:

- the demo scenario lineage graph (issue keys, labels, dates, display names) created by
  *Load demo scenario* — this data is synthetic and generated on your site;
- the app's settings (for example, which lineage backend to use).

## What the app does NOT do

- No external servers, databases, or analytics
- No cookies or tracking of any kind
- No sharing or sale of data to third parties
- No use of your data for model training

## Rovo agent and MCP tools

The Rovo agent and the MCP endpoint expose the same five actions under the same
permissions: every call runs as the requesting user with the same scopes as the panel.

## Retention and deletion

Data exists only while the app is installed on your site. Uninstalling the app removes
its access to your site. To request removal of stored demo data, open an issue at
[github.com/utkarsh-gaonkar/andon-app/issues](https://github.com/utkarsh-gaonkar/andon-app/issues).

## Contact

Questions: [github.com/utkarsh-gaonkar/andon-app/issues](https://github.com/utkarsh-gaonkar/andon-app/issues)
