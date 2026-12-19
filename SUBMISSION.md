# Devpost submission — Andon

Ready to paste. Review the **Inspiration** section — it names Pune and a brake bracket; change the details to match your own experience if they differ, because that paragraph is the one a judge remembers.

---

## Project name
**Andon**

## Elevator pitch (tagline, ~200 chars)
Field failures take weeks to triage because the evidence is scattered across six systems. Andon traces the whole failure lineage — part revision, supplier lot, sibling defects, prior decisions — in one click, and puts a number on how long you waited.

## Category
**Apps for Specialized Industries** — automotive and manufacturing quality.

## Bonus prizes selected
- [x] Best Agents — Rovo/Assignable agents
- [x] Best app with Atlassian MCP
- [x] Best Marketplace published app
- [ ] **Best apps with Teamwork Graph integration** — *conditional.*

Atlassian's brief for this prize is: "Connect data into the graph **or consume it from the API**." Andon does the second: it queries the graph with curated Teamwork Graph queries (`jiraWorkItemGoals`, `atlassianUserInTeams`, `atlassianTeamMembers`). The adapter is written, and the app ships a settings toggle so it activates the moment access is granted.

What it cannot do today is *demonstrate* that, because Teamwork Graph is EAP and requires **per-app allowlisting**. On my development site Atlassian's own Query Builder returns 21 results for the same site and user, while the Forge app receives `NEEDS_AUTHENTICATION_ERR` from `atlassian-token-service-key` — the service works, the app is not yet on the allowlist. A support request is filed.

**Claim it only if the ticket is granted before the deadline. Otherwise do not.** Ticking a box for a capability a judge cannot see tested is the one thing that would turn a strong submission into a dishonest one. See "How it models failure lineage" below for the technical detail, which is written to stand on its own merit either way.

---

## Inspiration

*Keep this human and specific. One paragraph, first person. This is the paragraph that makes a judge read the rest.*

I'm based in Pune, a few hours from one of India's largest automotive component clusters. A quality engineer at a supplier here gets a field failure — a brake bracket cracked at 18,000 km — and before anyone can decide whether it's a bad batch or a design problem, they spend two to three weeks assembling the answer across Jira, Confluence, supplier emails and warranty spreadsheets.

The decision that matters — is this a field action, and do we recall? — gets made on partial information, late. Not because anyone is careless, but because the evidence lives in six systems that don't talk to each other, and the one question nobody can answer is the simplest one: *how long have we known?*

Andon exists to answer that question with a number.

## What it does

A quality engineer opens a field failure in Jira. The **Andon Cord** panel shows them four things they would otherwise spend weeks assembling:

- **Lineage** — the part revision, supplier lot, vehicle program, every sibling defect that shares that lineage, the linked work, the goals the work rolls up to, the accountable owner and the owning team.
- **Exposure** — the earliest *observable* signal in the lineage, the days of latency since, and a chronological timeline showing when this failure mode first appeared versus when the organisation finally looked at it as a whole. Severity is derived from that gap.
- **Prior decisions** — every CAPA, engineering change request and design decision record already written about this failure mode, pulled from Confluence, classified and cited. So nobody re-litigates a decision made eighteen months ago.
- **A quality alert** — one click generates a Confluence page from the lineage, ready for a quality manager to review and publish.

The same five capabilities are exposed as a **Rovo agent** ("Andon Quality Engineer") and as **MCP tools**, so a quality engineer can drive them conversationally from Jira, or from Claude or Cursor.

## How I built it

*Be concrete about the modules — judges are checking the technology claim.*

Andon is a Forge app with one implementation and three surfaces:

- `jira:issuePanel` with **UI Kit 2** for the Andon Cord panel
- `rovo:agent` + five `rovo:action` modules so the agent can traverse the graph, compute exposure, find prior decisions, draft the alert and raise a CAPA
- `rovo:mcp` exposing those same five actions as MCP tools for third-party agents, plus an open-source `skill.md`
- `app.rovo` metadata so agents can discover the tools

The panel, the agent and the MCP server all call the same functions in a single shared module, so they cannot drift apart.

## How it models failure lineage

This is the part I'd point a judge at first, because it's the part that isn't a wrapper.

**The problem is literally a graph traversal.** The reason a field failure takes weeks is that the answer lives in the *relationships*: failure → part revision → supplier lot → sibling defects → epic → goal → team → people → prior decision record → earlier CAPA. Flat JQL cannot express that. The connection between "this bracket cracked at 18,000 km" and "we relaxed the weld-toe tolerance in revision B, agreed to review field data at twelve months, and never scheduled the review" exists only in the relationships.

### The honest note about Teamwork Graph

I wrote this app against Teamwork Graph's curated queries (`jiraWorkItemGoals`, `atlassianUserInTeams`, `atlassianTeamMembers`). Then, on the site I was developing against — Atlassian's own free developer site — **Atlassian's Query Builder failed on the simplest possible query**, `query { echo(myString: "andon") }`, with a generic server error. Not a scope problem, not my code: the graph's own console could not execute `echo`.

So the graph is Preview and was not reliable enough to build a product's core on. Rather than ship something that renders empty panels on some sites, lineage is read through a **provider abstraction**:

| Backend | When used | Status |
|---|---|---|
| **Forge Storage** | Default. The demo factory writes the full lineage graph — edges, goals, team, decisions — into app storage. | Shipped, working |
| **Teamwork Graph** | Opt-in via settings on a site where the graph is live. Curated queries resolve goals, owning team and team members. | Implemented, disabled by default |

The panel reports which backend answered (`Lineage: stored` vs `Lineage: Teamwork Graph`), so it never overstates itself. The traversal, the exposure engine and every view are identical either way — the app is not a stub waiting for the graph to come back.

**I am not claiming the Teamwork Graph bonus prize.** I could not demonstrate it working. A judge who installs this and finds empty graph panels after reading a graph claim would be right to mark the whole submission down, and that would be a fair call. Three honestly-earned bonus prizes beat four with a hole in one.

Sibling defects (issues sharing a supplier lot or part revision) use Jira REST label co-occurrence, because no curated query covers that edge — and I'd rather make an honest REST call than write a fragile traversal that pretends to be a graph query.

All reads use `api.asUser()`, so every result is permission-filtered: a quality engineer sees only what they can already see.

## Design decisions

- **Latency is the metric.** Most quality tooling shows a backlog. Andon shows the *gap* between when a failure first became observable and when it was acted on. That gap is the finding, and it's invisible in any list view.
- **Population is labelled a proxy.** It's derived from programs × lots and presented as an estimate, never dressed up as a precise unit count.
- **Diagnostics as a feature.** Graph scopes fail silently (empty results, no error), and Forge's consent errors surface as an opaque `NEEDS_AUTHENTICATION_ERR`. So Settings has **Test connections**, which probes each dependency independently and reports the failing layer. It sounds unglamorous until you've spent two days reading logs that told you nothing.
- **The demo factory.** A judge installs into a blank site. Settings → *Load demo scenario* builds a realistic brake-bracket field failure — 8 linked issues, all the manufacturing lineage labels, 3 Confluence decision records — in about a minute. Without it a judge sees an empty panel and cannot evaluate the product.

## Challenges

- **The graph promised more than it delivered.** I designed around Teamwork Graph, then found Atlassian's own Query Builder could not run `echo` on a developer site. Rebuilding the lineage provider around Forge Storage cost two days and a bonus prize, but it is the reason the app works on any site instead of only the lucky ones.
- **Silent failures are worse than loud ones.** Empty results with no error, and consent errors with no stack trace, meant most of a week went into learning what the platform was actually telling me. The fix was making the app diagnose itself.
- **Forge's `route` requirement bit twice.** Every request URL must come from `route` or `assumeTrustedRoute`, including paths assembled at runtime. After the second occurrence I wrote a static test that scans every `requestJira` call and fails the build on an untagged argument.

## What I learned

Building on Forge taught me that a platform's *documented* capabilities and its *working* capabilities are different things, and the gap is where projects die quietly. Teamwork Graph is documented beautifully and did not run. Scopes that fail silently, errors with no stack trace, consent prompts that loop — none of that is in a tutorial, and all of it is the actual work.

The other thing: I had a working app days before I had a *demonstrable* app. Those aren't the same. The demo factory — a button that builds a believable failure scenario in a blank site — turned out to matter more than any feature, because it's the difference between a judge seeing a product and a judge seeing an empty panel.

## What's next

Three things, in order of value:

1. **An 8D report generator.** The lineage and exposure data already contain most of the first three disciplines; the last five are structured writing. That's the artefact a quality manager actually has to produce.
2. **A connector for external QMS/MES data**, so supplier lot information arrives from the manufacturing system rather than requiring labels on issues.
3. **Re-enable the Teamwork Graph backend once the service is reliable**, so exposure is written back to the graph and other agents — not just this panel — can reason over it.

## Built with

`forge` · `forge-ui-kit` · `rovo-agent` · `rovo-mcp` · `forge-storage` · `jira-cloud` · `confluence-cloud` · `javascript` · `react` · `node.js`

---

## "How does your project meet the main technology requirement?"

> Andon is built on Atlassian Forge and integrates three Atlassian platform capabilities. It runs entirely as Forge modules — a UI Kit 2 Jira issue panel, a Rovo agent with five actions, and a Rovo MCP server — with no external hosting. It integrates with **Jira** (issue lineage, links, labels, CAPA creation), **Confluence** (reading prior decision records, writing quality alerts), **Rovo** (an assignable agent that invokes the five actions), and **Forge Storage** (the lineage graph itself). The lineage traversal is the core algorithm of the product, not an add-on: the value Andon provides is the set of relationships between failures, revisions, lots, goals and prior decisions that no single Jira issue contains. The app includes a Teamwork Graph adapter, but the graph service is in Preview and unreliable, so lineage is served from app storage by default.

---

## Judging-criteria self-check (delete before submitting)

| Criterion | Evidence in the submission |
|---|---|
| **Technological Implementation (20%)** | Four module types, one shared implementation across three surfaces, a lineage provider abstraction with two backends, 14 passing unit tests, and a diagnostic layer that distinguishes auth from transport from scope failure. Not a wrapper. |
| **Design (20%)** | Four-tab panel, real loading / empty / error states, settings, and a demo factory so the product is visible in 60 seconds on a blank site. |
| **Potential Impact (20%)** | Named persona (quality engineer at an automotive supplier), quantified problem (2–3 weeks per failure triage; late field-action decisions), and the demo shows the specific answer. |
| **Innovation / Idea (20%)** | Everyone builds "AI summarises my issues." Andon reasons across the failure lineage and makes *latency* the primary metric — a framing that doesn't exist in quality tooling today. |
| **Presentation (20%)** | Scripted 4:30 video, money shot at 0:50. |

## Pre-submit checklist

- [ ] Installation link works from a **logged-out browser**
- [ ] Judge instructions in `SETUP.md` step-by-step and tested by someone else
- [ ] Demo factory runs clean on a fresh site
- [ ] Video is **public** on YouTube, **under 5 minutes**, no third-party music or trademarks
- [ ] All four bonus prizes selected, write-ups included
- [ ] Marketplace listing **ticket link** captured (not just the submission)
- [ ] Submitted with ≥24 hours to spare
