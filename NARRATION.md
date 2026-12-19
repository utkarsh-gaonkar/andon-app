# Andon — final narration script

Recording-ready. Read exactly this. Word counts are calibrated to ~150 wpm, which is a
comfortable, unhurried pace. If a take runs long, cut from the middle, never the end.

**Total: 2:23 spoken**, plus ~50s of screen-only moments (demo factory, Rovo). Lands under 2:50.

Verified facts (11 Dec 2026, `CLSD-77`):
188 days · 8 signals · earliest `CLSD-79` 2026-06-07 · root 2026-09-10 (+95) · last `CLSD-83` 2026-11-20 (+166)
part rev B · lot L-2291 · program CH-42 · 3 decision records

---

## audio-01-problem.wav — target 0:18

Read slowly. This is the hook; do not rush it.

> Three customer vehicles. Front left brake, cracking noise, eighteen thousand kilometres. Same supplier lot.
>
> The warranty cost so far is small. The question that matters is not: is this a bad part? It's: was this knowable six months ago?

**Word count: 44. At 145 wpm ≈ 18s.**

Delivery: flat, matter-of-fact. No drama. The restraint is what makes the next number land.

---

## audio-02-panel.wav — target 0:15

> Andon answers that inside the issue. This is the failure lineage — the part revision, the supplier lot, the vehicle program, and every sibling defect that shares them. Eight signals, one failure.

**Word count: 38. ≈ 15s.**

Point at the tags as you say them: `Part rev B`, `Lot L-2291`, `Program CH42`.

---

## audio-03-188days.wav — target 0:22

**The money shot. Slowest delivery in the whole video.**

> But the number that matters isn't the count. It's this one.
>
> Two hundred — no. *[see note]*
>
> This failure was first observable on the seventh of June. It reached the failure report in September. Nobody looked at these eight signals as one problem until December. That's one hundred and eighty-eight days.

**Word count: 50. ≈ 21s at a deliberately slow pace.**

⚠️ **Delete the "Two hundred — no" line.** It's there so you notice the temptation. Never estimate this number; read it off the screen.

Delivery: slow, three sentences, full stop between each. Let "eighteen thousand kilometres" energy from segment 1 be replaced by something quieter. Then **stop. Do not fill the silence.**

---

## audio-04-decisions.wav — target 0:20

> Before anyone re-litigates this, Andon finds what's already been decided. A design record that relaxed the weld-toe tolerance on revision B. A twelve-month field review that was agreed — and never scheduled.
>
> Nobody here was careless. The evidence existed. It was never joined up.

**Word count: 47. ≈ 19s.**

The last two sentences are the thesis of the whole product. Do not rush them.

---

## audio-05-forge.wav — target 0:11

Satisfies the hackathon's "call out how you use Forge, plus any bonus prize features" tip
without spending a segment on it.

> "One Forge app, three surfaces. The panel you're looking at, a Rovo agent that answers the same questions in chat, and MCP tools for Claude or Cursor. All one implementation."

**Word count: 32. ≈ 11s.**

Say "Rovo agent" and "MCP tools" clearly — those are bonus-prize keywords and this is the only place they appear.

---

## audio-06-limitation.wav — target 0:26

Keep this as its **own file**, separate from the close. I need to cut it independently if timing runs long.

> One thing worth being straight about. I built this against Teamwork Graph. On my development site, Atlassian's own query builder couldn't run the simplest possible query. So lineage now reads through a provider with two backends: Forge Storage by default, Teamwork Graph when it's available. The panel tells you which one answered.
>
> It works everywhere, and it doesn't pretend.

**Word count: 62. ≈ 26s.**

Delivery: **flat and confident.** Not apologetic. You are describing engineering judgement, not confessing a failure. Slight downward inflection on "it doesn't pretend."

---

## audio-07-close.wav — target 0:18

> Quality teams don't have a data problem. They have a latency problem — and until now, nobody was measuring it.
>
> Andon measures it.

**Word count: 27. ≈ 13s, plus a 3-second hold.**

Delivery: Land "Andon measures it" and **stop dead.** No "thanks for watching." No music sting.

---

# Screen-first segments — narrate *after* recording

Record the screen, watch it back, then write narration to the real duration. Target under 25s each.

## screen-05-demo-factory.mp4

**Action:** Settings → Load demo scenario → wait → result card appears.

**Suggested narration (record against your actual timing):**
> "Everything you just saw runs on any site in about ninety seconds. Settings, load demo scenario — it builds a complete field-failure scenario with eight linked issues, so a judge doesn't have to invent data to evaluate this."

If it takes longer than 30s on screen, **cut this segment entirely.** A progress bar on camera is dead weight.

## screen-06-rovo-agent.mp4

**Action:** paste `Trace the failure lineage for CLSD-77 and tell me how many days of exposure we have` → let it finish.

**Suggested narration:**
> "The same five capabilities are a Rovo agent. A quality manager doesn't have to open Jira at all — they just ask."

If the agent takes more than 20s to answer, speed the footage up 2× and say the line over the compressed version. **Do not show the spinner in real time.**

---

# Recording notes

**Pace.** 150 wpm feels slow when you're speaking it and sounds normal when played back. You will want to speed up. Don't.

**Silence between segments.** Record 2 seconds of silence at the start and end of every file. This is my edit handle — without it I cannot cut without clipping your first word.

**Flubs.** Don't stop the recording. Pause two seconds, say the sentence again from the beginning. I'll cut the bad take.

**Numbers.** Read every figure off the screen. Never from memory. `188`, `8`, `June`, `September`, `December` — these are the only numbers that matter and there is no recovery from getting one wrong.

**Breath.** Take a real breath before each segment's first word. Nervous speakers run out of air mid-sentence, which is what makes narration sound rushed.

---

# File naming

```
audio-01-problem.wav
audio-02-panel.wav
audio-03-188days.wav
audio-04-decisions.wav
audio-05-forge.wav
audio-06-limitation.wav
audio-07-close.wav
screen-05-demo-factory.mp4
screen-06-rovo-agent.mp4
```

Send the six audio files first. I'll measure them, return a timing sheet, and you'll know exactly how long each screen recording must run.
