# Recording workflow — the right order

**Short answer: audio first for most segments, screen first for two of them.**

The rule depends on whether you know how long the screen action will take *before* you record it.

| Segment | Order | Why |
|---|---|---|
| 1. The problem (over the issue description) | **Audio first** | Static screen. Any duration works. |
| 2. The panel / lineage | **Audio first** | Static once loaded. |
| 3. **188 days** | **Audio first** | Static. You want the narration tight here. |
| 4. Prior decisions | **Audio first** | Static tab. |
| 5. **Demo factory** | **Screen first** | Takes 40–90 seconds and you cannot predict it. Record it, then narrate to the real length. |
| 6. **Rovo agent** | **Screen first** | The agent "thinks" for an unpredictable time. Narrate over what actually happened. |
| 7. Honest limitation / close | **Audio first** | Static. |

Talking over a spinner saying "it's generating" is the fastest way to sound amateur. Record those two, then fit the words to the clock.

---

## Phase 1 — Audio (60–75 min)

Record each segment as **its own file**. Never one continuous take.

**Setup**
- Phone voice-memo or Audacity. Phone is fine — modern phone mics are good.
- Quiet room, soft furnishings, no fan or AC hum.
- Microphone 15–20 cm from your mouth, slightly off-axis so plosives don't pop.
- **Record 2 seconds of silence before and after every segment.** That silence is your edit handle — it lets me cut cleanly without clipping words.

**Performing**
- Read the line, then **stop and breathe**. Don't rush to the next sentence.
- If you flub a word, don't stop the take — pause 2 seconds, say the sentence again from the start. I'll cut the bad one.
- Do a second pass of any segment you're unhappy with. Cheap insurance.

**File naming** (this matters — it's how I'll assemble)

```
audio-01-problem.wav
audio-02-panel.wav
audio-03-188days.wav
audio-04-decisions.wav
audio-07-close.wav
```

## Phase 2 — Timing sheet

Send me the audio files. I'll measure each one and return a table like:

| Segment | Duration | Cumulative end |
|---|---|---|
| 01 problem | 0:18 | 0:18 |
| 02 panel | 0:15 | 0:33 |
| 03 188 days | 0:22 | 0:55 |

**This is your shot list.** You now know exactly how long each screen recording must be.

## Phase 3 — Screen (90 min)

**OBS Studio** (free). Settings:

| Setting | Value |
|---|---|
| Resolution | 1920×1080 |
| Frame rate | 30 fps |
| Format | mp4 / H.264 |
| Audio | None — you're layering the good audio over it |
| Browser zoom | 110% |

**Per segment**
1. Start recording
2. Do the action slowly — move the mouse deliberately, don't hunt for buttons
3. Hold the final state for **3 seconds** (I need trailing frames to cut against)
4. Stop

**Record 5 seconds of extra at the start of every clip.** Gives me handles.

**File naming** matches the audio:

```
screen-02-panel.mp4
screen-03-188days.mp4
```

Screen segments whose audio you don't have yet (5 and 6) are recorded freely — just do the action properly and I'll trim to whatever the audio ends up being.

## Phase 4 — Send me everything

Attach all files in one message. They'll land in the workspace and I'll:

- Concatenate in order
- Trim dead air and bad takes
- Normalise audio to a consistent level across takes
- Add title card if you want one
- Burn in anything you need
- Check the total against the 3:00 judge cutoff
- Export 1080p H.264 that YouTube won't re-encode badly

You upload the result.

---

## The 3-minute problem

Judges **are not required to watch past 3:00**. Your current script is 3:45, so your ending may never be seen.

**Target: everything lands by 2:50.**

| Time | Segment | Length |
|---|---|---|
| 0:00 | Problem | 0:18 |
| 0:18 | The panel | 0:15 |
| 0:33 | **188 days** | 0:22 |
| 0:55 | Prior decisions | 0:20 |
| 1:15 | Demo factory | 0:25 |
| 1:40 | Honest limitation | 0:30 |
| 2:10 | Close | 0:20 |

That's **2:30**, with 30 seconds of slack. MCP and the quality alert are out — they're bonus surface, not the argument.

## Before you press record

- [ ] Notifications off (Windows Focus Assist)
- [ ] Close Slack, Discord, Gmail, WhatsApp Web
- [ ] Browser zoom 110%
- [ ] `CLSD-77` open on the Exposure tab, panel expanded
- [ ] `CLSD-79` open in a second tab
- [ ] Query Builder screenshot saved somewhere visible
- [ ] Water glass
- [ ] Phone on silent, face down
