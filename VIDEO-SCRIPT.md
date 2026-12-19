# Andon — video script

**Target: 3:45. Hard cap 5:00.** Built on `CLSD-77`, verified 11 Dec: 188 days, 8 signals, dates from field observations. Public on YouTube, unlisted is not allowed by the rules.
Record at 1920×1080, browser zoomed to 110% so text is readable in the embedded player.

Open these tabs before you start, in this order, so nothing loads on camera:

1. `CLSD-77` — the root failure, Failure lineage panel **expanded** on the Lineage tab
2. `CLSD-79` — the earliest signal (2026-06-07)
3. `CLSD-84` — a sibling with a different date
3. Rovo chat, empty
4. A blank Confluence page

---

## 0:00–0:20 — The problem

**On screen:** `CLSD-11`, reading the description slowly.

> "Three cars. Front left brake, cracking noise, eighteen thousand kilometres. Same supplier lot.
>
> The warranty cost is small. The open question is the expensive one: is this a bad batch, or a design problem? Answering that is a two-to-three week job, because the evidence is spread across Jira, Confluence, supplier records and warranty data."

**Do not** show the panel yet.

---

## 0:20–0:35 — The panel

**On screen:** scroll right, expand **Failure lineage**. Lineage tab visible.

> "Andon answers it in one click. This is the failure lineage — the part revision, the supplier lot, the vehicle program, and every sibling defect that shares them."

Point at the sibling list.

---

## 0:35–0:55 — The money shot

**On screen:** click **Exposure**.

> "But the number that matters isn't the count. It's this one.
>
> This failure was first observable on the seventh of June. It reached the failure report in September. Nobody looked at these eight signals as one problem until December.
>
> That's one hundred and eighty-eight days."

Then **stop talking for three seconds** and let the timeline sit on screen: `+0 / +95 / +166`.

**This is the shot that wins or loses the submission.** Do not talk over it.

---

## 0:55–1:25 — Prior decisions

**On screen:** click **Decisions**.

> "Before anyone re-litigates this, Andon finds what's already been decided — the design decision record that relaxed the weld-toe tolerance on revision B, and the review that was agreed at twelve months and never scheduled.
>
> Nobody is being careless here. The information existed. It just never sat in one place."

---

## 1:25–1:55 — The alert — **CUT IF CONFLUENCE STILL REFUSES CONSENT**

If the alert fails, skip to 1:55 and lose 30 seconds. Do not narrate a broken button.

**On screen:** click **Generate quality alert**. Show the generated content, then the Confluence page.

> "One click turns the lineage into a draft quality alert: the exposure, the timeline, the linked CAPAs, the decision record that explains the root cause. A quality manager reviews it and publishes."

---

## 1:55–2:35 — The agent

**On screen:** Rovo chat. Type the prompt, let it run.

> Prompt: `Trace the failure lineage for CLSD-11 and tell me how many days of exposure we have`

> "The same five capabilities are a Rovo agent. A quality manager doesn't have to open Jira at all — they ask."

Let the agent's answer land on screen. If it fails live, cut and re-record this segment; do not narrate a failure.

---

## 2:35–3:05 — MCP — **CUT UNLESS VERIFIED**

Only record this segment if the MCP tools list appeared and a call returned data. Otherwise skip straight to 3:05. A segment that shows an error is worse than no segment.

> "And because the same actions are exposed as MCP tools, an engineer working in Claude or Cursor can pull the same lineage into their own workflow — no Jira tab, no context switching."

Show the endpoint:
`https://mcp.atlassian.com/forge/fccf0dfc-3ad5-4029-ad94-35fdd10a13c9`

---

## 3:05–3:40 — The demo factory (do not skip)

**On screen:** Settings → **Load demo scenario** → result card → open the new root issue.

> "Everything you've seen runs on anybody's site in about ninety seconds. Settings, Load demo scenario. It builds a complete, realistic field-failure scenario — eight linked issues, three decision records — so a judge doesn't have to invent data to evaluate this."

---

## 3:40–4:15 — The honest limitation

**On screen:** the `Lineage: stored` lozenge, then the Settings connection check.

> "One thing worth being straight about. I built this against Teamwork Graph, and on the site I developed on, Atlassian's own Query Builder couldn't execute the simplest possible query — `echo`. The service is in Preview and it wasn't reliable enough to build a product's core on.
>
> So lineage reads through a provider with two backends: Forge Storage by default, Teamwork Graph when it's available. The panel tells you which one answered. It works everywhere, and it doesn't pretend."

**This segment is a strength, not an apology.** Judges notice when a builder knows exactly what their app can and can't do. Deliver it flat and confident.

---

## 4:15–4:30 — Close

**On screen:** back to the Exposure tab, the 187-day figure.

> "Quality teams don't have a data problem. They have a *latency* problem — and nobody was measuring it. Andon measures it."

---

## Recording notes

- **One take per segment, then stitch.** A single continuous take will eat an hour. Segments hide mistakes.
- **No music.** No third-party trademarks. Both are in the rules.
- **Don't record your face** unless you want to — a screencast is fine and much faster.
- **Kill notifications first.** Windows Focus Assist, close Slack/Discord/Gmail. A popup mid-money-shot is unrecoverable.
- **Record 5 seconds of quiet before each segment.** Gives you clean edit points.
- Upload as **Public**, title `Andon — failure lineage for manufacturing quality (Codegeist 2026)`.

## Before you hit record

- [ ] `CLSD-11` panel expanded, Lineage tab loaded
- [ ] Exposure reads **188 days / 8 signals / field-observation dates**
- [ ] Decisions tab shows 3 records
- [ ] Quality alert generates without an error
- [ ] Rovo agent responds to the prompt
- [ ] Demo factory runs clean (this is the segment most likely to embarrass you)
- [ ] Browser zoom 110%, notifications off
