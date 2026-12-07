# Devpost submission — Andon

Fill the `[BRACKETS]`, delete the editorial notes in *italics*, paste the rest.

---

## Project name
**Andon**

## Elevator pitch (tagline, ~200 chars)
Field failures take three weeks to triage because the evidence is scattered across six systems. Andon traces the whole failure lineage through Teamwork Graph in one click.

## Category
**Apps for Specialized Industries** — automotive and manufacturing quality.

## Bonus prizes selected
- [x] Best Agents — Rovo/Assignable agents
- [x] Best app with Atlassian MCP
- [x] Best apps with Teamwork Graph integration
- [x] Best Marketplace published app

---

## Inspiration

*Keep this human and specific. One paragraph, first person. This is the paragraph that makes a judge read the rest.*

[BRACKETS: 3–5 sentences. e.g. "I'm based in [city], a few kilometres from one of India's largest automotive component clusters. I kept hearing the same story from quality engineers: a field failure comes in, and before anyone can decide whether it's a bad batch or a design problem, they spend two to three weeks chasing the answer across Jira, Confluence, supplier emails and warranty spreadsheets. The decision that matters — is this a field action? — is made on partial information, late. Not because anyone is careless, but because the evidence lives in six systems that don't talk to each other."]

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

## How it uses Teamwork Graph

This is the part I'd point a judge at first, because it's the part that isn't a wrapper.

**The problem is literally a graph traversal.** The reason a field failure takes weeks is that the answer lives in the *relationships*: failure → part revision → supplier lot → sibling defects → epic → goal → team → people → prior decision record → earlier CAPA. Flat JQL cannot express that. The connection between "this bracket cracked at 18,000 km" and "we relaxed the weld-toe tolerance in revision B, agreed to review field data at twelve months, and never scheduled the review" exists only in the graph.

Andon consumes the graph through curated Teamwork Graph queries:

| Query | What it resolves |
|---|---|
| `jiraWorkItemGoals` | The goals and projects the failure rolls up to |
| `atlassianUserInTeams` | The owning team, via the assignee's membership |
| `atlassianTeamMembers` | The people accountable around it |

Sibling defects (issues sharing a supplier lot or part revision) use Jira REST label co-occurrence, because no curated query covers that edge — and I'd rather make an honest REST call than write a fragile traversal that pretends to be a graph query.

All reads use `api.asUser()`, so every result is permission-filtered: a quality engineer sees only what they can already see.

## Design decisions

- **Latency is the metric.** Most quality tooling shows a backlog. Andon shows the *gap* between when a failure first became observable and when it was acted on. That gap is the finding, and it's invisible in any list view.
- **Population is labelled a proxy.** It's derived from programs × lots and presented as an estimate, never dressed up as a precise unit count.
- **Missing graph scopes fail silently** on this platform — empty results, no error. So the Settings tab has a **Test connections** button that distinguishes a transport failure from an ungranted scope. That button exists because it cost me a day.
- **The demo factory.** A judge installs into a blank site. Settings → *Load demo scenario* builds a realistic brake-bracket field failure — 8 linked issues, all the manufacturing lineage labels, 3 Confluence decision records — in about a minute. Without it a judge sees an empty panel and cannot evaluate the product.

## Challenges

[BRACKETS: 2–3 real ones, ideally including a specific technical snag and how you solved it. Candidates:]
- Raw `cypherQuery` is unavailable to new apps, so the traversal had to be built from curated queries plus REST rather than arbitrary Cypher.
- Graph scopes fail silently when ungranted; debugging "empty but no error" led to building the diagnostic.
- [your own: something that broke during the build]

## What I learned

[BRACKETS: 2–4 sentences. Keep it honest and specific.]

## What's next

[BRACKETS: 2–3 sentences. e.g. Teamwork Graph connector for external QMS/MES data so supplier lot information flows in automatically; writing exposure back to the graph so other agents can reason over it; 8D report generation.]

## Built with

`forge` · `forge-ui-kit` · `rovo-agent` · `rovo-mcp` · `teamwork-graph` · `jira-cloud` · `confluence-cloud` · `javascript` · `react` · `node.js`

---

## "How does your project meet the main technology requirement?"

> Andon is built on Atlassian Forge and integrates three Atlassian platform capabilities. It runs entirely as Forge modules — a UI Kit 2 Jira issue panel, a Rovo agent with five actions, and a Rovo MCP server — with no external hosting. It integrates with **Jira** (issue lineage, links, labels, CAPA creation), **Confluence** (reading prior decision records, writing quality alerts), **Rovo** (an assignable agent that invokes the five actions), and **Teamwork Graph** (curated graph queries resolving goals, owning teams and team members). The Teamwork Graph traversal is the core algorithm of the product, not an add-on: the value Andon provides is the set of relationships between failures, revisions, lots, goals and prior decisions that no single Jira issue contains.

---

## Judging-criteria self-check (delete before submitting)

| Criterion | Evidence in the submission |
|---|---|
| **Technological Implementation (20%)** | Four module types, one shared implementation across three surfaces, real graph queries, 14 passing unit tests, a diagnostic for silent scope failures. Not a wrapper. |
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
