# TWG — how Andon uses Teamwork Graph

Notes on the integration, and on the traps. Written so the next person doesn't lose the days we did.

## What "integration" means here

Andon **consumes** the Teamwork Graph. It does not write to it, and it does not register a connector. The traversal is the product's core loop:

```
field failure (JiraWorkItem)
  → goals it rolls up to          jiraWorkItemGoals
  → assignee → teams              atlassianUserInTeams
  → team → members                atlassianTeamMembers
  → sibling signals by lot/rev    Jira REST (label co-occurrence)
  → prior decisions               Confluence REST (CQL)
```

Three of those four edges are Teamwork Graph curated queries. The fourth — "which other issues share this supplier lot" — is deliberately Jira REST, because no curated query covers label co-occurrence and inventing a fragile Cypher query for it would be worse than a fast, correct JQL search.

## Curated queries vs persisted Cypher

| | Curated queries | Persisted Cypher |
|---|---|---|
| Registration step | None | Must be registered via the TWG Query Builder against your app |
| Propagation delay | None | ~1 minute |
| Stability | Versioned and supported by Atlassian | Yours to maintain |
| Flexibility | Fixed traversals | Arbitrary graph patterns |

**Raw `cypherQuery` is unavailable to new apps.** If you are following an older tutorial that sends Cypher text directly, it will not work. Start with curated queries ([docs](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/)); if the traversal you need isn't in the catalogue, persist a Cypher query ([docs](https://developer.atlassian.com/platform/teamwork-graph/persisted-cypher-queries/)).

## Scopes — the trap that costs a day

Teamwork Graph scopes are `read:graph:<object>:<product>`, and there is **one per object type you touch — including types you traverse through but never return.**

Critical behaviour: **missing scopes do not error.** The query succeeds and omits the data. You get `{"data": {"jiraWorkItemGoals": {"edges": []}}}` and no hint why.

So:

1. Request a scope for **every** object type in the traversal, not just the ones you return.
2. The site admin must **grant** each one (admin.atlassian.com → Apps → Connected apps → Andon → Permissions).
3. Always call `diagnose()` — the panel's **Settings → Test connections** — before debugging anything else. It distinguishes a transport failure from an ungranted scope.
4. Note the Forge scope cap is **50**. Declare only what you touch.

Andon's scopes:

```yaml
- read:graph:issue:jira
- read:graph:project:jira
- read:graph:user:atlassian
- read:graph:team:atlassian
- read:graph:goal:atlassian
- read:graph:page:confluence
```

## Calling it

```js
import api from '@forge/api';

const res = await api.asUser().requestTeamworkGraph(
  `query($id: ID!) {
     jiraWorkItemGoals(id: $id, first: 25) {
       edges { node { __typename ... on AtlassianGoal { id displayName } } }
     }
   }`,
  { id: issueId }
);
const json = await res.json();
```

Two shapes catch people out:

- Results are **Relay connections**: `edges[].node`, with `pageInfo`. Flatten before use.
- `node` is a **union**. Always select `__typename` and use inline fragments (`... on AtlassianGoal`), or you get a GraphQL error.

## Limits

- `first` is **capped at 25**, and 25 is also the default. Requesting more is an error, not a truncation.
- Every row is **permission-filtered for the calling user**. Two users running the same query on the same issue can legitimately get different results — that's correct, not a bug.
- Use `api.asUser()` so the user's permissions apply. `api.asApp()` would read anything the app can see, which is the wrong posture for a quality tool.

## Debugging empty results

1. Panel → Settings → **Test connections**. Is `transport` ok?
2. If a probe is `EMPTY` with a working transport → the scope isn't granted. Step 5 of SETUP.md.
3. If scopes are granted and it's still empty → the site genuinely has no goals or teams. Load the demo scenario, or create a team in Atlassian Admin.
4. Only then consider the query shape.

## What we deliberately did not build

- **Writing into the graph** (`rovo:agentConnector`). Andon reads context; it doesn't pollute the graph with its own model of a failure.
- **A custom Teamwork Graph connector** for an external system. There is no external system in the demo, and fabricating one would be a shallow wrapper around an integration nobody asked for.
