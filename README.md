# Andon

**Pull the cord on a field failure. Get the whole failure lineage in one place.**

Andon is a Forge app for manufacturing quality teams. When a field failure surfaces in Jira, Andon traces it through the organisation's Teamwork Graph — part revisions, supplier lots, sibling defects, goals, owning teams, accountable people, and every decision already made about that failure mode — and turns three weeks of meetings into one screen.

Built for **Codegeist 2026**, category: **Apps for Specialized Industries**.

---

## The problem

A quality engineer at a manufacturer gets a warranty claim. Before they can decide anything — is this a one-off, a bad supplier lot, or a candidate for a field action — they have to answer four questions:

1. **What's affected?** Which part revision, supplier lot, vehicle program, and which other open work shares that lineage.
2. **What was already decided?** Was there a prior CAPA, a change request, a design tradeoff documented in Confluence?
3. **Who owns it and who decided it?** Not the assignee — the accountable engineer and the person who made the original call.
4. **How exposed are we?** How long has this failure mode been visible, and what's the affected population?

Today that takes **two to three weeks** of meetings and chat archaeology. The cost of poor quality accrues the whole time, and a *late* field-action decision costs far more than the engineering toolchain itself.

## Why this needs the Teamwork Graph

This problem is **literally a graph traversal**:

```
failure → part revision → supplier lot → sibling defects
        → epic → goal → team → people
        → prior decision record → earlier CAPA
```

Flat JQL cannot express it. The connection between *"this bracket cracked"* and *"we relaxed the weld-toe tolerance in revision B eighteen months ago and agreed to review field data at twelve months, and never did"* lives in the relationships between objects, not in any single issue. That is exactly what Teamwork Graph exists to model.

**The graph is not a feature here. It is the algorithm.**

---

## What it does

| Surface | Capability |
|---|---|
| **Andon Cord** (Jira issue panel) | One panel on a field failure: Lineage, Exposure, Decisions, Settings |
| **Lineage** | Part revisions, supplier lots, programs, sibling signals, linked work, goals, accountable owner and team |
| **Exposure** | Earliest observable signal, days of latency, population estimate, chronological signal timeline |
| **Decisions** | Prior CAPAs, change requests and design decision records from Confluence, classified and cited |
| **Quality alert** | One click generates a Confluence page from the lineage, ready for a quality manager to review |
| **Rovo agent** | "Andon Quality Engineer" — assignable, chat-driven triage backed by five actions |
| **MCP server** | The same five tools exposed over the Atlassian MCP server for third-party agents |

---

## Bonus prize eligibility

| Bonus prize | How Andon qualifies |
|---|---|
| **Best Agents — Rovo/Assignable agents** | `rovo:agent` module (Andon Quality Engineer) + five `rovo:action` modules the agent invokes: `andon-traverse-lineage`, `andon-compute-exposure`, `andon-find-prior-decisions`, `andon-draft-quality-alert`, `andon-create-capa` |
| **Best app with Atlassian MCP** | `rovo:mcp` module exposing all five actions as MCP tools at `https://mcp.atlassian.com/forge/<appId>`, verified against an external MCP client. A `skill.md` file is included in `skill/` |
| **Best apps with Teamwork Graph integration** | Consumes the graph via curated Teamwork Graph queries: `jiraWorkItemGoals`, `atlassianUserInTeams`, `atlassianTeamMembers`. The traversal is the core of the product, not a decoration |
| **Best Marketplace published app** | Submitted for Marketplace listing — see `SUBMISSION.md` for the review ticket link |

---

## Architecture

```
manifest.yml                 jira:issuePanel + rovo:agent + rovo:mcp + action + function
src/
  index.jsx                  UI Kit 2 issue panel — Lineage / Exposure / Decisions / Settings
  lib/andon.js               Teamwork Graph + Jira + Confluence access layer, and the traversal
  lib/seeder.js              Demo Factory — builds a full scenario in a blank site
  resolvers/index.js         Panel resolvers
  resolvers/quality-alert.js Confluence storage-format renderer
  resolvers/capa.js          CAPA creation
  actions/index.js           The five Rovo actions / MCP tools
  agent/prompt/              The agent's playbook (as a resource, not inline)
  icons/andon.svg
skill/SKILL.md               Open-source skill file for third-party agents
test/                        Handler wiring + exposure engine unit tests
```

**One implementation, three surfaces.** The panel, the Rovo agent and the MCP server all call the same functions in `lib/andon.js`. Nothing is duplicated, so they cannot drift apart — and a judge testing any one of them is testing the same real logic.

## Design decisions worth knowing

- **Curated Teamwork Graph queries, not raw Cypher.** New apps cannot use `cypherQuery`, and curated queries need no registration step or propagation delay. Where the catalogue doesn't cover an edge (sibling issues by label), we fall back to Jira REST rather than faking it.
- **Latency is the metric.** Most quality tooling shows you a backlog. Andon shows you the *gap* between when a failure first became observable and when the organisation acted on it as a whole. That gap is the finding.
- **Population is labelled a proxy.** `programs × lots` is an honest estimate, presented as one. It is never dressed up as a precise unit count.
- **Empty states teach.** Missing lineage tags produce an explanation and a next step, not a blank panel.
- **Silent scope failures are surfaced.** Missing Teamwork Graph scopes return empty results with no error — the most common way to lose a day on this platform. The Settings tab has a **Test connections** button that distinguishes a transport failure from an ungranted scope.

---

## Quick start for judges

1. Open the **installation link** (see `SUBMISSION.md`).
2. In Jira, open any issue → **Andon Cord** panel appears.
3. Open the **Settings** tab → **Load demo scenario**. This builds a realistic brake-bracket field failure with 8 linked issues and 3 decision records in about a minute.
4. Open the issue key it reports (e.g. `CH-1234`) and use the panel.
5. To test the agent: Rovo → Agents → **Andon Quality Engineer** → *"Triage CH-1234 and tell me our exposure"*.
6. To test MCP: see `SETUP.md` §7.

**Full setup, scope configuration and troubleshooting: [`SETUP.md`](./SETUP.md)**

---

## License

MIT — see `LICENSE`.
