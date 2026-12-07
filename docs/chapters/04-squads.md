# Chapter 4: Squads and handoffs

Jordan has made it through verification. Who should handle the claim from here? A **handoff** lets one assistant pass the live conversation to another. You can give a standalone assistant a handoff tool that reaches a saved assistant by ID, or group the assistants in a **squad** with a roster and a clear starting point. The first member takes the call.

Let’s build on the Avenford call from Chapter 3. Identification can verify Jordan, then hand over to Claims Intake for the accident details or Policy Advisor for a coverage question. Claims Intake can reuse the protected tool and verification state you already set up.

Use a squad when you want to see who belongs in the conversation together and set options for one member or the whole group. The roster defines membership. The handoff tools define where each assistant can send the caller. [Squads overview](https://docs.vapi.ai/squads) · [Handoff tool](https://docs.vapi.ai/squads/handoff)

## Build a squad

1. Create the assistants and give each one a focused job. For a claims flow, start with an identification assistant and a claims intake assistant.
2. Put the entry assistant first in `members`. Reference a saved assistant with `assistantId` or define a transient assistant inline with `assistant`.
3. Give the entry assistant a handoff tool and tell it in its prompt when to call the tool. Use the destination member's exact name for a route inside the squad.
4. Save the squad with the [Create Squad API](https://docs.vapi.ai/api-reference/squads/create) and start a call with its `squadId`. For a one-off call, pass the definition inline as `squad`. [Create Call API](https://docs.vapi.ai/api-reference/calls/create)

Start with two saved assistants. The request below gives Identification a route to Claims Intake and gives both assistants the same voice. Swap in your assistant IDs and use the exact saved name of the intake assistant.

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

### Check the first handoff

Start a browser test call on the squad, or use its `squadId` when you place a call. Play Jordan and finish verification, then ask to report an accident. Check three things in order. Identification should take the first turn, the correct handoff tool should fire after verification, and Claims Intake should pick up with a relevant question. If the right assistant answers but asks for information Jordan already gave, inspect the context sent with the handoff before changing its prompt. [Create Call](https://docs.vapi.ai/api-reference/calls/create) · [Pass context and variables](https://docs.vapi.ai/squads/handoff/context-and-variables)

## Apply squad and member overrides

| Scope | Field | Example |
| --- | --- | --- |
| One member in this squad | `members[].assistantOverrides` | Give Claims Intake a contextual first message and Identification its own handoff tool. |
| Every member in this squad | `membersOverrides` | Give all members the same voice and shared persona variables. |
| Every member for one call | `squadOverrides` on the call request or `assistant-request` response | Set caller-specific variables for the whole call. |

If two scopes set the same field, start with the one closest to the call. Call-level `squadOverrides` wins over `membersOverrides`, which wins over the member’s `assistantOverrides`. The higher scope replaces the whole field. Two exceptions matter here. `variableValues` merge by key, and `tools:append` adds tools across scopes.

Want Jordan to hear one persona across the call? Share a voice and a variable like `personaName` in `membersOverrides.variableValues`. Refer to that variable in each prompt, and let each specialist keep its own instructions. A shared `model` override can standardize model settings, but it will also replace a member-level `model` override, including its system prompt. [Assistant override rules](https://docs.vapi.ai/assistants/assistant-overrides#override-squad-members)

## Configure handoff tools

Where should the assistant be able to take this route? Put the tool at the scope that matches the answer.

| Where the route belongs | Configuration |
| --- | --- |
| Wherever the saved assistant runs | Add the tool to the saved assistant via `model.tools` or `model.toolIds`. A standalone route can target a saved assistant by `assistantId`. |
| Only when a particular assistant runs in this squad | Add the tool to that member's `assistantOverrides`, as in the build example. Keep the route out of the saved assistant if it also runs standalone. |
| Available to every member in this squad | Add the tool to `membersOverrides`. Use this scope only when every member should have that route. |

Use `tools:append` for inline tools or `model.toolIds` for saved tools in an override. Give each source assistant only the routes it needs. [Tools in overrides](https://docs.vapi.ai/assistants/assistant-overrides#tools-in-overrides)

**One destination.** Give the tool one entry in `destinations` and describe when to use it. The model decides when to call the tool, and the route is fixed. A router can use several single-destination tools, one per route.

**Multiple destinations.** Put the options in one tool's `destinations` array with distinct descriptions. The model supplies the selected target as the `destination` argument. For example, with members named `Claims Intake` and `Policy Advisor`, it can pass `{"destination":"Claims Intake"}` when the caller wants to open a claim. If you define custom function parameters, keep `destination` required and restrict it to the configured choices. [Handoff destinations](https://docs.vapi.ai/squads/handoff/destinations)

### Let your backend choose the destination

Suppose Avenford routes claims by region, and the allowed destinations live in its own system. Put a destination with `type: "dynamic"` and a `server.url` on the handoff tool. When it runs, your server receives `handoff-destination-request` and returns one destination. Use a saved assistant ID, a squad member name, or an inline assistant as appropriate. Here’s a response that chooses a saved claims specialist after the backend checks the call.

```json
{
  "destination": {
    "type": "assistant",
    "assistantId": "YOUR_CLAIMS_SPECIALIST_ID"
  }
}
```

Use the fixed destination examples above when you already know the route. Choose a dynamic destination when the decision depends on information your backend owns. Test what happens when the backend refuses the route as well as when it allows it. A handoff continues the conversation with another assistant. If Jordan asks to speak to a person on a phone line, use a Transfer Call tool and choose how the operator receives the call. [Handoff destinations](https://docs.vapi.ai/squads/handoff/destinations) · [Transfer Call tool](https://docs.vapi.ai/tools/transfer-call)

### Choose what context to pass

Once Claims Intake takes over, what does it need to know about the call so far? Use `contextEngineeringPlan` on each destination to choose which earlier messages the receiving model sees. You can make that decision separately for each route, including handoffs outside a squad.

| Option | When to use it |
| --- | --- |
| `lastNMessages` | Pass the latest `maxMessages` messages when the next stage needs only a short lead-in. |
| `all` | Pass the full available conversation when the next assistant needs to refer to details from earlier in the call. |
| `userAndAssistantMessages` | Pass the spoken exchange when the next assistant needs the dialogue and can work without tool calls or results. |
| `previousAssistantMessages` | Pass messages from before the outgoing assistant took over. This can help on a return to a router when it only needs the earlier dialogue. |
| `none` | Start the receiving assistant with no earlier messages when it can work from its own prompt and any call variables it needs. |

Try `lastNMessages` with `maxMessages: 10` if the next assistant needs a short lead-in. Once Identification verifies Jordan, Claims Intake might only need the latest description of the accident. A smaller window can reduce tokens, cost, and latency. If your test call shows the next assistant needs an older detail or tool result, give it more context. [Context engineering options](https://docs.vapi.ai/squads/handoff/context-and-variables#context-engineering)

You can pass just 10 messages at a handoff and still keep the full cross-assistant history for the transcript and analysis. Set `artifactPlan.fullMessageHistoryEnabled: true` on the assistant, the squad member, or the shared squad override. Keep `artifactPlan.transcriptPlan.enabled` on for any stage you want in the transcript. [Call artifacts across handoffs](https://docs.vapi.ai/assistants/call-recording#squad-and-transfer-behavior)

### Silent handoffs

A handoff can feel like one conversation. When Identification finishes, Claims Intake can pick up with a question about the accident without announcing the switch or replaying a standalone greeting.

1. In the source assistant's prompt, tell it to call the handoff tool without a spoken announcement. Set the tool's `request-start` message to `"content": ""` to suppress the default filler. Leave out `bot_say` and any spoken `request-complete` announcement. [Handoff messages](https://docs.vapi.ai/squads/handoff/messages-and-rejection#tool-messages) · [Dynamic tool messages](https://docs.vapi.ai/tools/dynamic-tool-messages)
2. In the receiving member's `assistantOverrides`, set `firstMessageMode` to `assistant-speaks-first-with-model-generated-message`, as shown above. A member can keep its fixed greeting for standalone calls and generate a contextual first line when reached in the squad. [First message modes](https://docs.vapi.ai/api-reference/assistants/create#request.body.firstMessageMode)
3. Pass the history the receiving assistant needs with the destination's `contextEngineeringPlan`. Prompt it to continue from the last turn, skip introductions, and avoid asking again for information it already received. For example, Claims Intake can open with “Where did the damage occur?” [Pass context and variables](https://docs.vapi.ai/squads/handoff/context-and-variables)

If callers should hear separate personas, use a short announcement at the handoff and coordinate it with the receiving assistant's opening line. A shared persona can also announce a transition when it helps the caller understand what's happening.

## Squad architecture patterns

Start with the route you’d expect Jordan to take. Can the call always move forward, or might Jordan change topics and come back to a specialist? The four patterns below help you draw those routes. Decide along the way whether the caller should hear one persona or several, especially if they might come back to the same assistant.

### Sequential

If every claim should follow the same steps, use a forward-only chain. Identification verifies the caller, Claims Intake collects the details, and Closing explains what happens next. Give each assistant a route to the next stage.

```mermaid
flowchart LR
  Identification --> Intake[Claims Intake] --> Closing
```

### Tree

Suppose Jordan might be calling about a new claim or an existing policy. A router can send claim calls to Claims Intake and coverage questions to Policy Advisor. Each branch owns the rest of that path, and the routes point away from the router.

```mermaid
flowchart LR
  Router --> Intake[Claims Intake]
  Router --> Questions[Policy Advisor]
```

### Orchestrator

What if Jordan wants to file a claim and then change the policy? Let a central assistant route to Claims Intake, Policy Changes, or FAQs. Each specialist hands back to the router when it finishes or when the topic changes. Keep those returns silent if you use one persona, and ask the router to pick up from the conversation without repeating its opening question.

```mermaid
flowchart LR
  Router[Orchestrator] <--> Intake[Claims Intake]
  Router <--> Changes[Policy Changes]
  Router <--> FAQ[FAQs]
```

### Network

If the specialists can tell where Jordan needs to go next, let them hand off directly. Claims Intake, Policy Changes, and FAQs can each reach the others. Give every route a specific trigger, and prompt each assistant to handle requests it owns before handing off so the caller doesn’t get sent in circles.

```mermaid
flowchart LR
  Intake[Claims Intake] <--> Changes[Policy Changes]
  Changes <--> FAQ[FAQs]
  FAQ <--> Intake
```

## Gate a handoff on verification

Reuse the [caller verification example from Chapter 3](./03-tools#tool-rejection-plan) in the sequential flow. Identification calls the verification status tool, and the backend checks the outcome for the current call. A response alias sets `callerVerification` to `verified` only after a successful check. The variable is available to Claims Intake after the handoff even if that assistant receives only recent messages. Reserve it for the verification tool. [Handoff context and variables](https://docs.vapi.ai/squads/handoff/context-and-variables)

Now try to send Jordan to Claims Intake before verification finishes. With this fragment on Identification’s `handoff_to_claims_intake` tool, Vapi rejects the attempt whenever the marker is missing or differs from `verified`. The call stays with Identification.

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

Make three test calls. Pass verification, fail verification, and try to hand off early. Check the logs to see that Claims Intake starts only after success, then listen for whether it picks up the conversation without a second greeting.

## Evaluate calls after handoffs

Imagine Identification verifies Jordan and the call ends with Claims Intake. Which assistant’s configuration tells Vapi what to extract? Vapi uses the effective artifact plan of the assistant active at the end, both inside a squad and after a standalone handoff. Put the IDs under `artifactPlan.structuredOutputIds`. If the verification output exists only on Identification, it’ll be missing from the final results. Treat a missing value as unavailable. [Structured outputs](https://docs.vapi.ai/assistants/structured-outputs)

Plan for a caller who hangs up at any point, even when the assistant has no tool to end the call. Give each assistant the structured outputs for the stages someone could have reached by then.

| Call flow | Where to configure the outputs |
| --- | --- |
| Sequential squad | Use `members[].assistantOverrides.artifactPlan` to include the current and earlier stages. Intent Recognition gets the intent output. Identification gets intent and verification. Claims Intake gets intent, verification, and intake completion. |
| Network or orchestrator squad | Use `membersOverrides.artifactPlan` to give every member the full set of output IDs when callers can reach stages in different orders. Avenford can use this shared setup with full message history enabled. |
| Standalone handoff | Add the relevant earlier-stage IDs to the destination assistant's saved artifact plan, or use `destinations[].assistantOverrides.artifactPlan` if they apply only when the assistant is reached through that handoff. |

Suppose Jordan hangs up during Identification. They never tried intake, so leave that call out of the intake completion metric. In a sequential squad you can add `claimIntakeSucceeded` from Claims Intake onward. If every member shares its outputs, use a status such as `not_reached`, `incomplete`, or `succeeded` to tell a skipped stage from one that began and then stopped.

For the shared setup below, `fullMessageHistoryEnabled: true` lets the analysis see evidence from earlier stages. Replace the three example IDs with your own structured output IDs. [Call artifacts across handoffs](https://docs.vapi.ai/assistants/call-recording#squad-and-transfer-behavior) · [Handoff destination overrides](https://docs.vapi.ai/squads/handoff/destinations)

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
