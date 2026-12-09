# SETUP — Andon

Everything needed to get Andon running, from zero to a working demo. Written so a judge can follow it without help.

---

## 0. Prerequisites

- Node.js **22.23+** (the Forge CLI refuses older versions — this bites people)
- A free Atlassian Cloud developer site with **Rovo activated**
- An [Atlassian API token](https://id.atlassian.com/manage/api-tokens)

---

## 1. Install the Forge CLI and log in

```bash
npm install -g @forge/cli@latest
forge --version          # must be 13.3.0+ for rovo:mcp
forge login              # email + API token
```

## 2. Provision your development site

```bash
forge site provision
```

You may press `Ctrl+C` while it provisions — it continues in the background. Run it again to check status or get the URL. **You can only have one active provisioned site**, so use it for everything.

Open the site and confirm:
- Jira loads and you can create an issue
- Confluence loads at `/wiki`
- **Rovo Chat is available** — this is a hard prerequisite for two bonus prizes

## 3. Create the app and set the app ID

```bash
forge create --template blank andon
```

Copy the `app.id` from the generated `manifest.yml` into this project's `manifest.yml`, replacing `PLACEHOLDER-APP-ID`.

> If you already have an app, run `forge register` instead.

## 4. Install dependencies and deploy

```bash
npm install
forge deploy
forge install --demo-site
```

Pick **Jira** when prompted (the panel lives in Jira). If asked about Confluence, allow it too — Andon writes quality alerts to Confluence.

## 5. Grant the Teamwork Graph scopes

**This is the step that decides whether the app works at all.**

The graph scopes are requested in `manifest.yml`, but a **site admin must grant them**. On a demo site you are the admin:

1. Go to [admin.atlassian.com](https://admin.atlassian.com) → your site → **Apps** → **Connected apps** (or **Manage apps**)
2. Select **Andon** → **Permissions**
3. Enable every `read:graph:*` permission

> **Missing scopes do not raise an error.** Queries simply succeed and return nothing. If your panel shows no goals and no team, this is almost always why. Use the panel's **Settings → Test connections** button: `EMPTY — scope likely not granted` means exactly that.

Scopes Andon requests:

| Scope | Used for |
|---|---|
| `read:graph:issue:jira` | Work items in the traversal |
| `read:graph:project:jira` | Project objects reached through goals |
| `read:graph:user:atlassian` | Accountable people and team members |
| `read:graph:team:atlassian` | Owning team |
| `read:graph:goal:atlassian` | Goals the work rolls up to |
| `read:graph:page:confluence` | Decision records |

## 6. Verify the graph connection

Open any Jira issue → **Andon Cord** panel → **Settings** tab → **Test connections**.

Expected:

```
Transport      ok
teams          ok
goals          ok
```

If `transport` is `failed`, the app isn't installed or Rovo isn't activated. If a probe says `EMPTY`, re-check step 5.

## 7. Load the demo scenario

In the same panel: **Settings → Load demo scenario**.

This creates, in about a minute:

- **8 Jira issues** forming a realistic brake-bracket field failure — incoming inspection finding, NVH bench observation, supplier NCR, customer complaint, warranty cluster, teardown report, a prior CAPA, and the root field failure
- **All the labels** that carry the manufacturing lineage: `part-rev:B`, `lot:L-2291`, `program:CH42`, `fm:bracket-crack`
- **Issue links** from the root failure to every sibling
- **3 Confluence decision records** — a design decision record, a prior CAPA, and a quality spec

It reports the root issue key (e.g. `CH-1234`). **Open that issue** — the panel now has a full lineage to work with.

> The demo factory picks a project and space it can write to automatically. If it fails, run it once from a Jira project that exists — see Troubleshooting.

## 8. Test the Rovo agent

1. In Jira, open **Rovo** → **Agents** → **Andon Quality Engineer**
2. Ask: *"Triage CH-1234 and tell me our exposure"*
3. The agent should call `andon-traverse-lineage`, then `andon-compute-exposure`, then `andon-find-prior-decisions`, and answer in the AFFECTED / MISSED SIGNAL / ALREADY DECIDED / ACCOUNTABLE / RECOMMENDATION structure from its prompt

If the agent doesn't appear, the app isn't installed with Rovo enabled, or Rovo isn't activated on the site.

## 9. Test the MCP server (bonus prize evidence)

1. Get your app ID: the UUID portion of `app.id` in `manifest.yml`
2. Your tools are served at `https://mcp.atlassian.com/forge/<appId>`
3. **An admin must enable external exposure**: [admin.atlassian.com](https://admin.atlassian.com) → **Apps** → **Sites** → your site → **Connected apps** → select Andon → turn on the tools to expose
4. In your MCP client (Claude Desktop, Cursor, etc.) add a remote MCP server pointing at that URL
5. Complete the OAuth consent screen — select the site, review scopes, approve
6. Ask the client: *"Use the andon tools to compute our exposure on CH-1234"*

The five tools exposed: `andon-traverse-lineage`, `andon-compute-exposure`, `andon-find-prior-decisions`, `andon-draft-quality-alert`, `andon-create-capa`.

A ready-to-use `skill.md` for third-party agents is in `skill/SKILL.md`.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Panel shows "no failure lineage yet" | Issue has no `part-rev:` / `lot:` / `fm:` label | Load the demo scenario, or add a label like `lot:L-2291` |
| Goals and team are empty | Graph scopes not granted | Step 5, then **Test connections** |
| `Transport failed` | App not installed / Rovo not activated | `forge install --demo-site`; check Rovo in admin |
| Demo factory: "No Jira project available" | No project visible to the app | Create a project in Jira first, or use the Forge demo site's seeded data |
| Demo factory: "No Confluence space available" | No space visible | Create a space at `/wiki` |
| CAPA create returns 400 naming the issue type | `Task` doesn't exist in your project | Edit `issuetype.name` in `src/resolvers/capa.js` |
| `forge deploy` rejects the manifest | `app.rovo` metadata or a module key is malformed | The manifest is validated by `npm test`; run it |
| Rovo agent doesn't list the actions | Actions not deployed | `forge deploy` then `forge install --upgrade` |

## Local checks

```bash
npm run verify   # version guard + UI lint + handler wiring + unit tests
forge deploy     # bundles and validates the manifest
```

> **Never run `npm audit fix --force`.** It is semver-blind and downgrades
> `@forge/react` to 10.x, silently replacing UI Kit 2 components with
> incompatible UI Kit 1 ones. The version guard in `npm run verify` catches it.
> Recovery: [`FIX-DEPENDENCIES.md`](./FIX-DEPENDENCIES.md).

`npm test` verifies that every `handler:` path in `manifest.yml` resolves to a real export, that every action points at a declared function, and that every MCP tool maps to a real action. Run it before every deploy — it catches the class of mistake that wastes an hour.
