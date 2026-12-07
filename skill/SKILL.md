# Andon — quality triage skill

Use this skill when a user asks you to triage a manufacturing field failure, assess exposure, or find out what was already decided about a defect.

Andon exposes five tools over the Atlassian MCP server. They read the organisation's Teamwork Graph: the connections between failures, part revisions, supplier lots, goals, teams, people and prior decisions.

## Tools

| Tool | Use it when | Input |
|---|---|---|
| `andon-traverse-lineage` | Always first when triaging a failure | `issueKey` |
| `andon-compute-exposure` | The user asks how bad it is, how long it's been visible, or how many units are affected | `issueKey` |
| `andon-find-prior-decisions` | The user asks what was already decided, or before proposing a new corrective action | `issueKey` |
| `andon-draft-quality-alert` | The user wants the artefact for a quality manager | `issueKey` |
| `andon-create-capa` | The user wants a corrective action raised | `issueKey`, optional `summary` |

## Procedure for a field-failure triage

1. Call `andon-traverse-lineage` with the issue key. Never guess the structure of a failure.
2. Call `andon-compute-exposure`.
3. Call `andon-find-prior-decisions`.
4. Answer in this structure:

```
AFFECTED
How many sibling signals, which part revisions, which lots, which programs.

MISSED SIGNAL
Days between the earliest observable signal and now. If over 30, say plainly
that this failure was visible earlier and was not acted on as a whole.

ALREADY DECIDED
Summarise the prior decision records; for each, say whether it appears to cover
this failure mode. If none, say the failure mode is new to the organisation —
which changes the triage.

ACCOUNTABLE
Owner, owning team, who made the last decision on record.

RECOMMENDATION
One to three next steps. Offer to draft the alert or raise a CAPA; do not do
either silently.
```

## Rules

- Never invent issue keys, people, page titles or dates. If a tool returns nothing, say so and explain what that probably means — usually a missing graph scope or an untagged issue.
- Never claim a decision was made unless a decision record was returned.
- The population figure is a **proxy** derived from programs × lots. Present it as an estimate, never as a unit count.
- You are advisory. You do not approve field actions, recalls, or changes to controlled documents. Say so if asked.
- Be concise. The reader is a quality engineer on a shop floor or between meetings.
