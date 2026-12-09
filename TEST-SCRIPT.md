# Andon — acceptance test script

**For:** whoever is driving the browser (human or AI assistant)
**Purpose:** find where reality differs from what the code expects.
**Rule:** *report, do not fix.* Every edit made in two places at once is how a comma becomes a semicolon. The person who wrote the code makes the fixes.

---

## Before you start

Two terminal windows, both in `D:\github\andon-app`:

**Terminal A — live logs (leave running the whole session):**
```powershell
forge logs -e development
```

**Terminal B — commands you'll need:**
```powershell
forge install list
```

Confirm **both** Jira and Confluence are listed. If Confluence is missing, the quality-alert test will fail for a boring reason and it isn't a code bug.

**Use a plain Jira Software project, not `CLSD`.**
`CLSD` is a Jira Service Management project, which has two different issue surfaces (customer portal vs agent view). Forge issue modules only render in the agent view. Testing on plain Jira Software removes an entire class of confusion. Create a project if needed, or find one already on the site.

**Ignore this warning everywhere:**
```
Warning: Forge CLI supports Node.js 22.x or 24.x.
```
It's cosmetic on your Node 26. Do not act on it.

---

## TEST 1 — Does the surface appear?

1. Open any issue in a plain Jira Software project.
2. Look in the issue's context area — a collapsible row labelled **Andon Cord**.
3. Also check `•••` (more actions) near the top-right of the issue view.

| Result | Meaning |
|---|---|
| ✅ A labelled "Andon Cord" row is present | Pass — go to Test 2 |
| ❌ Nothing anywhere | Report it. Check `forge install list` first. |

---

## TEST 2 — Does the panel render? ⭐ highest priority

Expand **Andon Cord**.

**Expected, in order:**
1. A spinner with **"Tracing failure lineage…"**
2. Then either the tabs, or an empty-state card reading **"This issue has no failure lineage yet"** with a **Re-check** button

Either of those is a **pass**. The empty state is correct for an issue with no lineage labels.

| Result | Meaning |
|---|---|
| ✅ Spinner, then empty state or tabs | **UI Kit 2 renders.** Biggest unknown cleared. |
| ❌ Blank / white / grey box | Render bug. Open F12 → Console, screenshot any red error, report it. |
| ❌ Red error text in the panel | Report the exact text. |

If blank, also report what Terminal A prints at that moment.

---

## TEST 3 — Connection check

Inside the panel → **Settings** tab → **Test connections** button.

**Expected output, three lines:**

| Field | Good value | Bad value |
|---|---|---|
| Transport | `ok` | `failed` |
| teams | `ok` | `EMPTY — scope likely not granted` / `failed` |
| goals | `ok` | `EMPTY — scope likely not granted` / `failed` |

**Report all three verbatim.** They are diagnostic, not pass/fail:
- `Transport failed` → install or Rovo problem
- `Transport ok` but probes `EMPTY` → Teamwork Graph scopes not active (admin console fix, not code)
- all `ok` → graph is live, best case

---

## TEST 4 — Demo factory

Same panel → **Settings** tab → **Load demo scenario** button. Wait up to ~2 minutes.

**Expected:** a green success message naming a project key and an issue key, e.g.
> Scenario created in CH — open **CH-1234**

It also creates 3 Confluence pages.

| Result | Report |
|---|---|
| ✅ Success + issue key | Note the issue key — you need it for Tests 5–8 |
| ❌ Error message | Paste the **exact** text. It names the failing step. |
| ⚠️ Partial | Paste the full error and whatever Terminal A logged |

Check Terminal A: any red `ERROR` line here matters.

---

## TEST 5 — Lineage tab (on the seeded root issue)

Open the issue key from Test 4. Expand Andon Cord → **Lineage** tab.

**Expected:**
- Lozenge tags including `Part rev B`, `Lot L-2291`, `Program CH42`
- **Sibling signals** table with roughly 6 rows (CH-… keys, dates, statuses)
- **Accountable people** — Owner name, possibly a Team and team members
- **Linked work** — several issue keys
- **Goals this work rolls up to** — may be empty; note which

| Check | Report |
|---|---|
| Tags present | yes / no |
| Sibling signals row count | a number |
| Owner shown | name or "Unassigned" |
| Team resolved | yes / no |
| Goals listed | count, or empty |

*Team/goals being empty is acceptable if Test 3 showed `EMPTY` — that's scopes, not code.*

---

## TEST 6 — Exposure tab

**Expected:**
- An **Exposure** label with a coloured severity Lozenge
- Three big numbers: **Days since first signal**, **Signals in lineage**, **Population**
- A **"The missed signal"** message referencing an issue key and a date
- **Signal timeline** table with `+0`, `+30`, `+85`… day offsets, the root row marked `(root)`
- Part-rev and Lot lozenges under "What is at risk"

| Check | Report the actual value |
|---|---|
| Severity | Critical / High / Medium / Low |
| Days since first signal | a number (should be large, 100+) |
| Signals in lineage | a number (should be ~7) |
| Timeline first row offset | should be `+0` |

**This is the core of the product.** If the numbers are sensible, the app's central claim works.

---

## TEST 7 — Decisions tab

**Expected:** a list of ~3 prior decision records, each with a kind label such as:
- `CAPA — prior corrective action`
- `Design decision record`
- `Specification`

Each with a title and possibly an author/date.

| Check | Report |
|---|---|
| Number of records | a number |
| Kinds shown | list them |
| Any `[object Object]` or raw JSON visible | yes/no — that's a rendering bug |

---

## TEST 8 — Generate quality alert

On the Decisions tab → **Generate quality alert page** button.

**Expected:** a green success message naming the created page.

Then open Confluence (`/wiki`) and find that page. **Expected content:** a "Quality Alert — <key>" page with sections 1–6: Failure, Exposure, Signal timeline, Prior decisions, Linked work, Goals.

| Result | Report |
|---|---|
| ✅ Page created + sections present | paste the page title |
| ❌ Error | exact text |
| ⚠️ Page created but sections empty | which sections are empty |

---

## TEST 9 — Rovo agent

In Jira, open **Ask Rovo** → **Agents** → look for **Andon Quality Engineer**.

Ask exactly: `Triage <issueKey> and tell me our exposure`

**Expected:** the agent calls `andon-traverse-lineage`, `andon-compute-exposure`, `andon-find-prior-decisions`, then answers with headings: **AFFECTED / MISSED SIGNAL / ALREADY DECIDED / ACCOUNTABLE / RECOMMENDATION**.

| Result | Report |
|---|---|
| Agent appears in list | yes / no |
| Actions invoked (visible in chat) | names, or "none shown" |
| Answer structure followed | yes / no / partial |
| Answer invented data not in the app | yes / no |

---

## TEST 10 — Settings persist

Change **Jira project key** to something else, **Save settings**, then reload the issue page and reopen the panel.

**Expected:** the saved value is still there.

---

## Do not test yet

- **MCP endpoint** — needs an admin to enable external exposure first. Skip.
- **Marketplace listing** — not built yet. Skip.

---

# REPORT BACK — copy this template

Fill it in and send it as one block. Precision beats prose; "it didn't work" costs a round trip.

```
TEST 1 surface appears:        PASS / FAIL — where found:
TEST 2 panel renders:          PASS / FAIL — saw:
        F12 console errors:    (paste or "none")
TEST 3 transport / teams / goals:  ... / ... / ...
TEST 4 demo factory:           PASS / FAIL — issue key:
        error text (if any):   (exact)
TEST 5 lineage — tags/siblings/owner/team/goals:  ... / ... / ... / ... / ...
TEST 6 exposure — severity/days/signals/timeline: ... / ... / ... / ...
TEST 7 decisions — count/kinds: ... / ...
TEST 8 alert page:             PASS / FAIL — page title:
TEST 9 Rovo agent:             found: Y/N  actions shown: ...  structure: Y/N
TEST 10 settings persist:      PASS / FAIL

TERMINAL A red ERROR lines during session (paste verbatim, all of them):
```

---

## Triage — what each failure means

| Symptom | Owner | Not a code bug? |
|---|---|---|
| Panel never appears | Check install first, then manifest | Possibly placement |
| Panel blank, console error | **Me** — UI Kit 2 prop issue | No |
| `Transport failed` | Install / Rovo activation | Not code |
| probes `EMPTY`, transport `ok` | Grant `read:graph:*` in admin console | Not code |
| Demo factory "No Jira project" | Site has no writable project | Not code |
| Demo factory "No Confluence space" | No space exists | Not code |
| `[object Object]` on screen | **Me** — render bug | No |
| Alert page empty sections | **Me** | No |
| Agent answers with invented keys | **Me** — prompt needs tightening | No |
| Any red `ERROR` in Terminal A | **Me** — paste the stack trace | No |
