# Today — 10 Dec. Final test day.

Video tomorrow. Everything below is ordered by **how much it protects your prize chances**, not by how interesting it is.

Report back after each numbered block. Don't batch them.

---

## The 15-minute test that could add a 4th prize pool

**Go back to the Teamwork Graph Query Builder and run `echo` again.**

https://teamwork-graph.atlassian.com/query-builder → site `one-atlas-gmly` →

```graphql
query { echo(myString: "andon") }
```

It failed on 9 Dec with a generic server error. That may have been a **transient outage**, not a permanent state.

**Why this is worth 15 minutes:** the graph adapter is already written and sitting behind a flag. If `echo` works now, you flip `useTeamworkGraph: true` and gain a fourth bonus pool — the one currently at zero — without writing a line of code.

| Result | Action |
|---|---|
| Returns `"andon"` | Tell me immediately. We enable the graph adapter and test it. |
| Same generic error | Confirmed dead. We leave it and stop thinking about it. |

---

## Block 1 — The number (10 min)

Open **the newest root issue** from your last seed (should be `CLSD-22`, but check the factory card) → **Exposure**.

- [ ] "Days since first signal" reads **~188**, not 0
- [ ] Severity lozenge is **Critical** (red)
- [ ] "Signals in lineage" reads **8**
- [ ] Footnote reads *"Dates from: field-observation dates."*
- [ ] Timeline's first row has offset **+0** on a **June 2026** date

**If any of these fail, stop and report.** This is the money shot; without it the video has no centrepiece.

---

## Block 2 — The other two tabs (10 min)

On the same issue:

- [ ] **Lineage** shows: part rev B, lot L-2291, program CH-42, ~7 siblings, 3 decision records
- [ ] **Decisions** shows 3 records with distinct kinds (design decision, CAPA, spec)
- [ ] The header lozenge says `Lineage: stored`, **not** `Teamwork Graph`

---

## Block 3 — The quality alert (15 min)

Click **Generate quality alert**.

- [ ] It either succeeds, or fails with a message that names the cause
- [ ] If it succeeds: is the generated content actually good? Does it read like something a quality manager would edit and publish?

**This is your worst-known surface.** Confluence has been failing consent since day one. If it's still broken:

- Option A — we fix consent (see Block 4)
- Option B — I re-point the alert at a **Jira comment** on the root issue. You lose the polished Confluence page, keep the capability, and adjust one video line.

**Either outcome is fine. Knowing which, today, is what matters.**

---

## Block 4 — Confluence consent (10 min, only if Block 3 failed)

1. Open `https://one-atlas-gmly.atlassian.net/wiki` in a new tab
2. If any consent/space-selection prompt appears, complete it
3. Back on the issue → Settings → **Test connections**
4. Report what `confluenceRest` says

---

## Block 5 — MCP (20 min, highest uncertainty)

You have never tested this. It's a whole bonus prize.

Easiest route — MCP Inspector:

```powershell
npx -y @modelcontextprotocol/inspector
```

In the inspector UI:

- Transport: **SSE** (or Streamable HTTP if offered)
- URL: `https://mcp.atlassian.com/forge/fccf0dfc-3ad5-4029-ad94-35fdd10a13c9`
- Connect, then authenticate if prompted
- **List tools** — you should see all five: `andon-traverse-lineage`, `andon-compute-exposure`, `andon-find-prior-decisions`, `andon-draft-quality-alert`, `andon-create-capa`
- Call `andon-compute-exposure` with `{"issueKey": "CLSD-22"}` (or whatever your root key is)

Report: **does the tool list appear, and does a call return data?**

If the inspector is awkward, Claude Desktop → Settings → Connectors → Add custom connector with that URL is a fallback.

---

## Block 6 — Record the exact values you'll quote (5 min)

Write these down now so tomorrow's recording isn't interrupted by arithmetic:

| Value | Yours |
|---|---|
| Root issue key | |
| Days since first signal | |
| Signals in lineage | |
| Earliest signal issue key | |
| Earliest signal date | |
| Number of prior decisions | |

---

## What I'd skip today

- Re-seeding again (unless Block 1 fails)
- Testing on a second project type
- Any new feature
- Reading more docs

**The build is done enough.** Today is about finding out what's broken before the camera rolls, not adding anything.

---

## Tomorrow's order (so it's decided)

1. Record blocks in the order in the script — segments, not one take
2. Upload to YouTube as **Public** the moment recording finishes
3. Then, and only then, touch the Devpost text

**Do not write submission prose before the video exists.** The video is the hard deadline; prose can be fixed right up to submission.
