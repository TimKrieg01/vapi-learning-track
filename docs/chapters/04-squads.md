# Chapter 4: Squads and handoffs

A **squad** is a named or inline configuration that groups one or more assistants for a call. The first member starts the call. A **handoff** changes which assistant handles the live conversation. A standalone assistant can use a handoff tool to reach another saved assistant by ID without starting the call as a squad.

Jordan’s call used one Avenford assistant in the Tools chapter. With a squad, Identification can verify Jordan, then hand the call to Claims Intake to collect the accident details or to the Policy Advisor for coverage questions. Claims Intake can reuse the protected tool and verification state introduced in Chapter 3.

Use a squad when you want an explicit roster and entry point, plus shared or member-specific settings for that configuration. The roster shows which assistants belong together. The handoff tools define the routes they can take. [Squads overview](https://docs.vapi.ai/squads) · [Handoff tool](https://docs.vapi.ai/squads/handoff)

## Build a squad

1. Create the assistants and give each one a focused job. For a claims flow, start with an identification assistant and a claims intake assistant.
2. Put the entry assistant first in `members`. Reference a saved assistant with `assistantId` or define a transient assistant inline with `assistant`.
3. Give the entry assistant a handoff tool and tell it in its prompt when to call the tool. Use the destination member's exact name for a route inside the squad.
4. Save the squad with the [Create Squad API](https://docs.vapi.ai/api-reference/squads/create) and start a call with its `squadId`. For a one-off call, pass the definition inline as `squad`. [Create Call API](https://docs.vapi.ai/api-reference/calls/create)

This Create Squad request uses two saved assistants. Replace the example IDs and use the exact saved name of the intake assistant. The identification assistant gets the route through its member override, and both members get the same voice through the squad's shared override.

```json
{
  "name": "Claims intake",
  "members": [
    {
      "assistantId": "00000000-0000-4000-8000-000000000001",
      "assistantOverrides": {
        "tools:append": [
          {
            "type": "handoff",
            "function": { "name": "handoff_to_claims_intake" },
            "destinations": [
              {
                "type": "assistant",
                "assistantName": "Claims Intake",
                "description": "Begin claim intake after caller verification succeeds.",
                "contextEngineeringPlan": { "type": "lastNMessages", "maxMessages": 10 }
              }
            ],
            "messages": [{ "type": "request-start", "content": "" }]
          }
        ]
      }
    },
    {
      "assistantId": "00000000-0000-4000-8000-000000000002",
      "assistantOverrides": {
        "firstMessageMode": "assistant-speaks-first-with-model-generated-message"
      }
    }
  ],
  "membersOverrides": {
    "voice": { "provider": "vapi", "version": 2, "voiceId": "Elliot" }
  }
}
```

The destination description guides the model's routing decision. Add the [rejection plan below](#gate-a-handoff-on-verification) to enforce the verification requirement.

## Apply squad and member overrides

| Scope | Field | Example |
| --- | --- | --- |
| One member in this squad | `members[].assistantOverrides` | Give Claims Intake a contextual first message and Identification its own handoff tool. |
| Every member in this squad | `membersOverrides` | Give all members the same voice and shared persona variables. |
| Every member for one call | `squadOverrides` on the call request or `assistant-request` response | Set caller-specific variables for the whole call. |

For conflicting fields, call-level `squadOverrides` wins over `membersOverrides`, which wins over member `assistantOverrides`. The higher scope replaces the entire conflicting field. The exceptions are `variableValues`, which merge by key, and `tools:append`, which accumulates across scopes.

For a single customer-facing persona, share the voice and a variable such as `personaName` in `membersOverrides.variableValues`. Refer to that variable in each member's prompt so specialists can keep their own instructions while speaking as the same persona. A shared `model` override can standardize model settings, but it also supersedes any member-level `model` override, including a member-level system prompt. [Assistant override rules](https://docs.vapi.ai/assistants/assistant-overrides#override-squad-members)

## Configure handoff tools

Attach a tool where the route should be available.

| Where the route belongs | Configuration |
| --- | --- |
| Wherever the saved assistant runs | Add the tool to the saved assistant via `model.tools` or `model.toolIds`. A standalone route can target a saved assistant by `assistantId`. |
| Only when a particular assistant runs in this squad | Add the tool to that member's `assistantOverrides`, as in the build example. Keep the route out of the saved assistant if it also runs standalone. |
| Available to every member in this squad | Add the tool to `membersOverrides`. Use this scope only when every member should have that route. |

Use `tools:append` for inline tools or `model.toolIds` for saved tools in an override. Give each source assistant only the routes it needs. [Tools in overrides](https://docs.vapi.ai/assistants/assistant-overrides#tools-in-overrides)

**One destination.** Give the tool one entry in `destinations` and describe when to use it. The model decides when to call the tool, and the route is fixed. A router can use several single-destination tools, one per route.

**Multiple destinations.** Put the options in one tool's `destinations` array with distinct descriptions. The model supplies the selected target as the `destination` argument. For example, with members named `Claims Intake` and `Policy Advisor`, it can pass `{"destination":"Claims Intake"}` when the caller wants to open a claim. If you define custom function parameters, keep `destination` required and restrict it to the configured choices. [Handoff destinations](https://docs.vapi.ai/squads/handoff/destinations)

### Choose what context to pass

Set `contextEngineeringPlan` on each handoff destination to control which earlier messages the receiving assistant's model sees. Choose it per route, including for handoffs outside a squad.

| Option | When to use it |
| --- | --- |
| `lastNMessages` | Pass the latest `maxMessages` messages when the next stage needs only a short lead-in. |
| `all` | Pass the full available conversation when the next assistant needs to refer to details from earlier in the call. |
| `userAndAssistantMessages` | Pass the spoken exchange when the next assistant needs the dialogue and can work without tool calls or results. |
| `previousAssistantMessages` | Pass messages from before the outgoing assistant took over. This can help on a return to a router when it only needs the earlier dialogue. |
| `none` | Start the receiving assistant with no earlier messages when it can work from its own prompt and any call variables it needs. |

Start with `lastNMessages` and `maxMessages: 10` on a sequential route where the next stage needs only recent dialogue. For example, Claims Intake can often start from the caller's latest description once Identification has verified them. A smaller window can reduce input tokens, cost, and latency and keep the model focused on relevant details. Use a larger window or a different option when tests show the destination needs older details or tool results. [Context engineering options](https://docs.vapi.ai/squads/handoff/context-and-variables#context-engineering)

The live context window and the post-call record are configured separately. You can pass just 10 messages at every handoff and still retain the full cross-assistant history for the transcript and analysis with `artifactPlan.fullMessageHistoryEnabled: true`. Set it on the assistant's artifact plan or through a squad member or shared squad override. Keep `artifactPlan.transcriptPlan.enabled` on for stages you want transcribed. [Call artifacts across handoffs](https://docs.vapi.ai/assistants/call-recording#squad-and-transfer-behavior)

### Silent handoffs

A silent handoff lets the next assistant carry on without announcing the switch or replaying a standalone greeting.

1. In the source assistant's prompt, tell it to call the handoff tool without a spoken announcement. Set the tool's `request-start` message to `"content": ""` to suppress the default filler. Leave out `bot_say` and any spoken `request-complete` announcement. [Handoff messages](https://docs.vapi.ai/squads/handoff/messages-and-rejection#tool-messages) · [Dynamic tool messages](https://docs.vapi.ai/tools/dynamic-tool-messages)
2. In the receiving member's `assistantOverrides`, set `firstMessageMode` to `assistant-speaks-first-with-model-generated-message`, as shown above. A member can keep its fixed greeting for standalone calls and generate a contextual first line when reached in the squad. [First message modes](https://docs.vapi.ai/api-reference/assistants/create#request.body.firstMessageMode)
3. Pass the history the receiving assistant needs with the destination's `contextEngineeringPlan`. Prompt it to continue from the last turn, skip introductions, and avoid asking again for information it already received. For example, Claims Intake can open with “Where did the damage occur?” [Pass context and variables](https://docs.vapi.ai/squads/handoff/context-and-variables)

If callers should hear separate personas, use a short announcement at the handoff and coordinate it with the receiving assistant's opening line. A shared persona can also announce a transition when it helps the caller understand what's happening.

## Squad architecture patterns

These four patterns describe which handoff routes you give each assistant. In every pattern, decide whether the caller should hear one persona or several. This matters especially in orchestrator and network designs, where the caller may move several times or revisit the same assistant.

### Sequential

Use a forward-only chain when the business process has a fixed order. The identification assistant verifies the caller, Claims Intake collects the details, and Closing confirms the next steps. Each assistant can hand off only to the next stage.

```mermaid
flowchart LR
  Identification --> Intake[Claims Intake] --> Closing
```

### Tree

Use a tree when the initial intent determines a branch. A routing assistant sends a caller who wants to file a claim to Claims Intake, or someone asking about existing coverage to Policy Advisor. Each branch owns the rest of that path, and the routes point away from the entry assistant.

```mermaid
flowchart LR
  Router --> Intake[Claims Intake]
  Router --> Questions[Policy Advisor]
```

### Orchestrator

Use a central routing assistant when callers may need several specialists in one call. The orchestrator routes to Claims Intake, Policy Changes, or FAQs. Each specialist hands back to the orchestrator when it finishes or when the caller changes topics. All cross-specialist routing goes through the orchestrator. With one persona, keep these returns silent and prompt the orchestrator to resume from the conversation instead of repeating its opening question.

```mermaid
flowchart LR
  Router[Orchestrator] <--> Intake[Claims Intake]
  Router <--> Changes[Policy Changes]
  Router <--> FAQ[FAQs]
```

### Network

Use direct routes when the specialists can decide where the caller needs to go next. Claims Intake, Policy Changes, and FAQs can each hand off directly to either of the others. Give every route a specific trigger and prompt each assistant to handle requests within its own scope before handing off so overlapping intents don't send callers in circles.

```mermaid
flowchart LR
  Intake[Claims Intake] <--> Changes[Policy Changes]
  Changes <--> FAQ[FAQs]
  FAQ <--> Intake
```

## Gate a handoff on verification

Reuse the [caller verification example from Chapter 3](./03-tools#tool-rejection-plan) in the sequential flow. Identification calls the verification status tool, and the backend checks the outcome for the current call. A response alias sets `callerVerification` to `verified` only after a successful check. The variable is available to Claims Intake after the handoff even if that assistant receives only recent messages. Reserve it for the verification tool. [Handoff context and variables](https://docs.vapi.ai/squads/handoff/context-and-variables)

Add this fragment to the identification member's `handoff_to_claims_intake` tool. If the model tries to hand off early, Vapi rejects the attempt while the verification marker is missing or has any value other than `verified`. The call stays with Identification.

```json
{
  "rejectionPlan": {
    "conditions": [
      {
        "type": "liquid",
        "liquid": "{% if callerVerification == 'verified' %}false{% else %}true{% endif %}"
      }
    ]
  }
}
```

The backend still authorizes each protected request against the verified identity for the call. For a handoff that itself must be authorized server-side, use a dynamic destination and have the webhook return the destination only after checking the backend's verification state. [Handoff rejection rules](https://docs.vapi.ai/squads/handoff/messages-and-rejection#rejection-plan) · [Dynamic handoff destinations](https://docs.vapi.ai/squads/handoff/destinations#dynamic-handoffs)

Test a successful verification, a failed verification, and an attempted handoff before verification. In the call logs, check that Claims Intake starts only after success, and listen for a contextual opening without a second greeting.

## Evaluate calls after handoffs

Structured output definitions are attached to assistants through `artifactPlan.structuredOutputIds`. Vapi extracts them when the call ends, using the effective artifact plan of the assistant active at that point. This applies to handoffs between standalone assistants as well as handoffs inside a squad. If Identification verifies the caller and the call ends with Claims Intake, a verification output configured only on Identification will be missing from the final results. A missing output means the result is unavailable. It doesn't establish that verification failed. [Structured outputs](https://docs.vapi.ai/assistants/structured-outputs)

Configure structured outputs for every assistant in the flow. A caller can hang up at any stage, even when the assistant has no tool to end the call. The right set of outputs depends on which stages the caller may have reached by then.

| Call flow | Where to configure the outputs |
| --- | --- |
| Sequential squad | Use `members[].assistantOverrides.artifactPlan` to include the current and earlier stages. Intent Recognition gets the intent output. Identification gets intent and verification. Claims Intake gets intent, verification, and intake completion. |
| Network or orchestrator squad | Use `membersOverrides.artifactPlan` to give every member the full set of output IDs when callers can reach stages in different orders. Avenford can use this shared setup with full message history enabled. |
| Standalone handoff | Add the relevant earlier-stage IDs to the destination assistant's saved artifact plan, or use `destinations[].assistantOverrides.artifactPlan` if they apply only when the assistant is reached through that handoff. |

In the sequential example, attach a boolean `claimIntakeSucceeded` starting at Claims Intake. A caller who hangs up during Identification never attempted intake and should stay out of an intake completion metric. When every member shares the same outputs, use a status such as `not_reached`, `incomplete`, or `succeeded` to distinguish a skipped stage from one that began and then stopped.

Include `fullMessageHistoryEnabled: true` on the effective artifact plan so analysis can use evidence from earlier stages. This shared squad example keeps full history and includes three output IDs. Replace them with your structured output IDs. [Call artifacts across handoffs](https://docs.vapi.ai/assistants/call-recording#squad-and-transfer-behavior) · [Handoff destination overrides](https://docs.vapi.ai/squads/handoff/destinations)

```json
{
  "membersOverrides": {
    "artifactPlan": {
      "fullMessageHistoryEnabled": true,
      "structuredOutputIds": [
        "00000000-0000-4000-8000-000000000011",
        "00000000-0000-4000-8000-000000000012",
        "00000000-0000-4000-8000-000000000013"
      ]
    }
  }
}
```

Keep the post-call verification result for reporting. Use the backend verification decision for the live [handoff gate](#gate-a-handoff-on-verification). Test a hangup during verification and another during intake. In each call's `artifact.structuredOutputs`, check which outputs are present and whether the intake result, if present, reflects what happened.

## Check your understanding

<ChapterQuiz :chapter="4" />
