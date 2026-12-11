# Understanding Andon — what you built and why it matters

Read this once before recording. You should be able to explain any part of it without notes.

---

# Part 1 — What Jira actually is

You've been clicking around it for days. Here's the mental model.

### The core object: the issue

Everything in Jira is an **issue**. An issue is a single unit of work — a bug, a task, a support request, an incident. Each one has:

| Field | Meaning | Example from your app |
|---|---|---|
| **Key** | Unique permanent ID. `PROJECT-123` | `CLSD-22` |
| **Summary** | One-line title | "Field failure: CH-42 brake bracket cracks at 18k km" |
| **Description** | The detail | The three-cars paragraph |
| **Status** | Where it is in the workflow | `To do` |
| **Type** | What kind of work | `Task`, `Bug`, `Story`, `Epic` |
| **Assignee** | Who owns it | (unassigned in your seed) |
| **Reporter** | Who raised it | Utkarsh Gaonkar |
| **Labels** | Free-text tags | `lot:L-2291`, `part-rev:B` |
| **Links** | Typed relationships to other issues | `relates to CLSD-12` |
| **Components** | Named parts of the product | (unused here) |

**Issues live inside projects.** Your project is `CLSD`. Every issue key starts with the project key.

### The thing that surprises people: everything is just issues

A Jira project doesn't have a "defects table" and a "supplier table". It has issues, and you encode meaning into them with **labels, types, and links**. This is why your app works the way it does — and it's the single most important thing to understand about the design.

When your seeder creates a supplier non-conformance report, it isn't creating a special object. It's creating an issue with the label `lot:L-2291` and a summary that starts with "Supplier NCR:".

### Labels are the trick

Labels look trivial — just tags — but they're the only built-in way to attach arbitrary structured data to an issue without a custom field admin.

Your app encodes the entire manufacturing lineage into labels:

| Label | Means |
|---|---|
| `part-rev:B` | This defect involves part revision B |
| `lot:L-2291` | Supplier lot L-2291 |
| `program:CH42` | Vehicle program CH-42 |
| `fm:bracket-crack` | Failure mode: bracket cracking |
| `first-observed:2026-06-05` | **When this became observable in the field** |

Then this Jira Query Language (JQL) search finds siblings:

```
labels IN (part-rev:B, lot:L-2291) AND key != CLSD-22
```

That's "every other issue sharing this part revision or lot." That's the lineage. **No graph database required** — just labels and a query.

### What JSM is (your project is one)

Your project `CLSD` is a **Jira Service Management** project — note the URL says `/servicedesk/`. JSM is the variant built for support teams: it adds request queues, SLAs, and a customer portal.

It matters for one reason: **JSM projects are where field failures arrive.** A customer complaint becomes a request. That's the front door of the whole story, which is why shipping an issue-panel app into JSM was the right call.

### The other pieces you used

- **Confluence** — Atlassian's wiki. Where decision records, specifications, and quality alerts live. Your app writes here.
- **Jira links** — typed relationships (`relates to`, `blocks`, `is caused by`). Your seeder wires all 7 siblings to the root with `relates to`.
- **Rovo** — Atlassian's AI layer. You registered an **agent** with 5 actions so it can call your functions.
- **Forge** — the app platform you deploy to. Runs your code inside Atlassian's infrastructure.

---

# Part 2 — The manufacturing problem

You need this to speak credibly. This is the world your app lives in.

### The scenario, concretely

A car maker ships a vehicle. At 18,000 km the front-left brake bracket cracks. The customer hears a noise. The dealer sees it.

Now: **was that one bad part, or a design flaw in two million cars?**

That question is worth millions. Answer it wrong in either direction and you either recall unnecessarily or fail to recall when you should. And the answer is *distributed across records that nobody joined up.*

### The vocabulary

You'll use these terms in the video. Know them cold.

**Andon** — Japanese for "lantern." In the Toyota Production System, it's the cord any worker pulls to **stop the production line** when they see a defect. Pulling the cord halts everything because a defect that continues downstream gets exponentially more expensive.

That's the name of your app. An andon cord is a **stop-the-line signal**. Your app is the quality engineer's version: the thing that makes the organisation stop and look. **Say this in the video — it's a genuinely good name and judges will appreciate it.**

**CAPA** — Corrective and Preventive Action. The formal process for fixing a quality failure and preventing recurrence. In regulated industries it's not optional; it's audited. CAPA-118 in your demo is a *prior* CAPA about the same supplier — raised for a different program, which is why it didn't prevent this.

**NCR** — Non-Conformance Report. Raised when a supplier ships something that doesn't meet spec.

**Supplier lot / batch** — A quantity of parts made together, identified by a lot number. Traceability unit. If one part in a lot is bad, the whole lot is suspect.

**Part revision** — Engineering change level. Rev A, Rev B, Rev C. Rev B relaxed a tolerance — which is what made this bracket more sensitive to weld variation.

**Deviation** — Formal permission to accept non-conforming material. In your demo, `DEV-0441` accepted out-of-tolerance weld undercut. Someone signed off on it.

**Containment** — Stopping bad product from spreading. The supplier fixed their process but only contained stock still at their factory — everything already shipped was loose in the world.

**Field failure** — The product fails in a customer's hands, not in the factory.

**Eight Disciplines (8D)** — The standard problem-solving report structure used to answer "what happened and how do we stop it." Your app's "what's next" mentions generating one.

**Tier 1 / Tier 2 supplier** — A car maker buys assemblies from Tier 1s, who buy components from Tier 2s. Varuna Precision in your demo is a supplier in that chain. Quality problems propagate up it.

### Why the problem is genuinely hard

Look at the seven siblings your app finds:

| Issue | What it was |
|---|---|
| Bench test | A 6 Hz resonance shift was *observed and filed as an observation* |
| Supplier NCR | Weld current drifting on line 3 |
| Incoming inspection | Weld-toe undercut outside tolerance — **accepted under deviation** |
| Customer complaint | Dealer replaced the pads. **Wrong diagnosis.** |
| Warranty cluster | Three claims in six weeks, linked only *after the fact* |
| Teardown report | Fatigue confirmed, initiation long before the first complaint |

Every one of those was individually handled. **Nobody looked at them together.** Six separate teams each did their job correctly and the organisation still missed it.

That is the insight your product sells: the failure wasn't in any single ticket, it was in the *absence of a relationship between them.*

---

# Part 3 — What your app does, in these terms

Now map it back.

### Lineage tab

Reads the labels, runs the JQL sibling search, resolves links, and pulls the stored edges (goals, team, decisions). Produces:

- Part revision B, lot L-2291, program CH-42
- 7 sibling issues
- The goals this work rolls up to
- The accountable owner and their team
- The 3 prior decision records

**In one line:** *"Every record that touches this failure, in one view, without searching six systems."*

### Exposure tab — the actual product

This is the part that isn't a dashboard.

It takes every signal in the lineage, finds the date each became **observable**, and computes:

- **How many days since the first signal** (188 in your demo)
- **Severity** derived from that gap
- **A timeline** showing when each symptom appeared, relative to the first

**In one line:** *"This failure was knowable 188 days ago. The organisation has been looking at pieces of it ever since."*

Why this is the entire pitch: **quality teams measure defects and backlogs. Nobody measures latency** — the gap between knowable and acted-on. That gap is where the money goes. A part that fails at month one costs one repair; the same part failing after a 188-day delay costs a recall.

And note what your fix today actually did. Jira's `created` date is when the ticket was *filed*. The failure was observable *long before* that. Using `created` would have measured the wrong thing and reported zero — which is exactly what the Rovo agent caught. That's a genuinely good story for the video: **the metric had to come from the field, not from the ticketing system.**

### Decisions tab

Prior CAPAs, design decision records, specifications. So an engineer doesn't re-litigate something settled eighteen months ago — and so a judge can see why this happened despite everyone following process.

The killer detail in your demo: the design decision record says a 12-month field review was **agreed and never scheduled**. That's the specific, human reason the failure escaped. Say that in the video.

### Quality alert

One click turns the lineage into a Confluence page: exposure, timeline, linked CAPAs, root-cause decision record. Ready for a quality manager to review and publish.

**Why it exists:** the artefact a quality manager actually has to produce. Not a report someone reads once — the thing that goes into the CAPA file.

### Settings

Project key, Confluence space, demo factory, and a connection check. Unglamorous, but it's what makes the app evaluable on a blank site in 90 seconds.

---

# Part 4 — Why this is built the way it is

### One implementation, three surfaces

The same five functions are exposed as:

1. **The panel** — a UI Kit 2 Jira issue panel
2. **A Rovo agent** — so a quality manager can ask in chat
3. **MCP tools** — so an engineer in Claude or Cursor can pull lineage into their own workflow

They call *the same code*, so they cannot drift apart. That's the point: it's not three features, it's one capability with three front doors.

### Why every read is `asUser()`

`api.asUser()` means the app acts as the logged-in user, so **all permissions still apply**. A contractor can't see supplier costs through your app. Judges care about this — say it.

### Why the demo factory exists

A judge installs into an empty site. Without seeded data they see an empty panel and can't evaluate anything. The factory builds a complete, believable failure scenario in about a minute. **It's not a gimmick; it's the difference between being evaluated and not.**

### Why lineage is in Forge Storage (the honest bit)

You built against Teamwork Graph, then found Atlassian's own Query Builder couldn't run `echo` on a developer site. Rather than ship something that renders empty on some sites, lineage reads from a provider with two backends: Forge Storage by default, the graph when available. The panel says which one answered.

**Say this in the video.** It reads as engineering judgement, and it pre-empts the obvious technical question.

---

# Part 5 — Video vocabulary and framing

### The three sentences that carry the video

1. *"A field failure takes weeks to triage because the answer lives in the relationships between records, not in any one record."*
2. *"Andon measures the gap between when a failure became knowable and when it was acted on. Nobody was measuring that gap."*
3. *"This failure was observable 188 days ago."*

If you only land three sentences, land those.

### Words to use / avoid

| Use | Avoid |
|---|---|
| "quality engineer", "supplier", "field failure" | "user", "customer" (too generic) |
| "latency", "the gap" | "insight", "actionable insights" |
| "the evidence", "the record" | "data" (too abstract) |
| "observable" | "detected" (different meaning — detection implies someone noticed) |
| "root cause", "containment" | "issue" (overloaded in Jira) |

### Questions a judge might ask — and your answers

**"Isn't this just a JQL search?"**
> "The search finds siblings. The product is the exposure metric and the decision history around them. A JQL search can't tell you that the earliest signal was 188 days ago, or that a 12-month review was agreed and never scheduled."

**"Why not a standalone quality tool?"**
> "Because the evidence is already in Jira and Confluence. The engineer doesn't want another system to check; they want the one they're already in to show the relationships."

**"How do you handle permissions?"**
> "Every read uses `asUser`, so results are filtered exactly as Jira would filter them for that person."

**"What's hard about this?"**
> "The relationships. Anyone can list issues. Knowing that a bench test observation, a supplier deviation, and a warranty cluster are the same failure mode requires encoding lineage and then reasoning over time."

**"Does the AI do the work?"**
> "The agent is a front door, not the engine. The traversal and the exposure calculation are deterministic code. The agent lets you invoke them conversationally."

**"What did you cut?"**
> "Teamwork Graph. It's in Preview and it didn't run reliably on my site, so I built a provider with two backends rather than ship something that breaks on some installs."

---

# Part 6 — A two-minute self-check

Before you record, explain these out loud. If any answer doesn't come easily, re-read that section.

1. What is an andon cord, and why is the app named after it?
2. What's the difference between a supplier lot and a part revision?
3. Why does the app use labels instead of a custom database?
4. What exactly does the Exposure number measure — and what does it *not* measure?
5. Why would a JQL search alone be insufficient?
6. What's in Forge Storage versus what's read live from Jira?
7. What does CAPA-118 have to do with this failure, and why didn't it prevent it?
8. If a judge asks "is this a wrapper?", what's your answer?

---

# One last thing

You built this in a domain — automotive quality — that you learned while building. That's normal and it's fine. But the video will only convince a judge if *you* sound like someone who understands why a quality engineer cares.

The thing to hold onto: **a quality engineer's real fear isn't finding a defect. It's having had the evidence for six months and not having joined it up.** Your app is the thing that joins it up.

Say that, and the video works.
