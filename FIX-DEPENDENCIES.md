# FIXING THE DEPENDENCY BREAK

`npm audit fix --force` downgraded `@forge/react` **12.6.1 → 10.8.0** and `@forge/bridge` **7.5.0 → 5.8.0**.

The UI is built on **UI Kit 2**. In `@forge/react` 10.x, components like `Text` exist but are the **UI Kit 1** versions with completely different props. Mixing UI Kit 1 and UI Kit 2 in one render tree renders nothing in production. It will not fail at bundle time — it fails in front of a judge.

---

## The one thing to understand

**Never run `npm audit fix --force` on a Forge app.**

`--force` is semver-blind. It saw advisories inside Atlassian's own dependencies (`@atlaskit/*`, `prismjs`, `prosemirror-view`, `glob`) and "fixed" them by downgrading your **direct** dependencies to versions whose transitive trees didn't have those advisories.

Those advisories are:
- inside packages Atlassian ships and maintains
- not reachable from your code
- **not yours to fix**

A Forge app has no user-facing attack surface for a `prosemirror-view` paste handler. Chasing audit zeros here breaks the app and wins nothing. Ignore the warnings.

---

## Recovery (Windows PowerShell)

From `D:\github\andon-app`:

```powershell
# 1. Nuke the broken tree
Remove-Item -Recurse -Force node_modules
Remove-Item -Force package-lock.json

# 2. Reinstall from the pinned package.json
npm install --no-audit

# 3. Verify. This MUST print "all 18 required UI Kit 2 components present"
node test/versions.test.mjs
```

Expected output:

```
OK    @forge/react 12.6.1
OK    @forge/bridge 7.5.0
OK    @forge/api 6.4.3
OK    @forge/resolver 1.8.0
OK    all 18 required UI Kit 2 components present
```

If step 3 still fails, `npm install` picked up the old lockfile from cache:

```powershell
npm cache clean --force
Remove-Item -Recurse -Force node_modules
Remove-Item -Force package-lock.json
npm install --no-audit
```

---

## Then install the Forge CLI

`forge` is not on your PATH. That's step 3's real blocker.

```powershell
# Check your Node version first — the CLI requires 22.23.4 or newer
node --version
```

If it's **below 22.23.4**, install Node LTS from [nodejs.org](https://nodejs.org) first. The Forge CLI now hard-refuses older runtimes with `Unsupported Node.js version`.

```powershell
npm install -g @forge/cli@latest
forge --version      # expect 13.3.0+ for the rovo:mcp module
```

**If `forge` still isn't recognised after a successful global install**, it's a Windows PATH problem — the npm global bin directory isn't on PATH. Check where it went:

```powershell
npm config get prefix
```

Then add `<that path>` (or `<that path>\bin`) to your user PATH:

```powershell
# Add permanently, then open a NEW terminal
[Environment]::SetEnvironmentVariable(
  "Path",
  [Environment]::GetEnvironmentVariable("Path","User") + ";$(npm config get prefix)",
  "User"
)
```

Close and reopen PowerShell. `forge --version` should now work.

> **Note:** your terminal shows npm 11.13.0 and warns that 12.2.3 is available. Leave it. Do not `npm install -g npm` mid-build — it's unrelated to any problem you have.

---

## Then continue

```powershell
forge login
forge site provision
```

Once you have a site, edit `manifest.yml` and replace `PLACEHOLDER-APP-ID` with the `app.id` from `forge create --template blank andon`, then:

```powershell
npm run verify     # version guard + UI lint + handler wiring + unit tests
forge deploy
forge install --demo-site
```

Then **grant the Teamwork Graph scopes** — `SETUP.md` §5. This is the step that decides whether the app works at all.

---

## What changed in the repo so this can't recur

| Change | Effect |
|---|---|
| All dependencies **pinned to exact versions** (no `^`) | `npm install` can't drift |
| `.npmrc` with `save-exact=true` | Future installs stay pinned |
| `test/versions.test.mjs` | Fails loudly if `@forge/react` ≠ 12.6.1 or a UI Kit 2 component disappears |
| `npm run verify` | Runs the guard + UI lint + handler wiring + unit tests in one command |

Run `npm run verify` before every `forge deploy`.
