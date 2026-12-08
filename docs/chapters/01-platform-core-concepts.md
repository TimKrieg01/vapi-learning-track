# Chapter 1: Platform core concepts and ontology

What has to happen between a caller saying hello and an assistant helping them? Start with one call and follow it through Vapi. You’ll meet the pieces you’ll use in later chapters and see where to look when you’re ready to configure them.

You decide what the assistant should do and which systems it can use. Vapi connects it to your callers, runs the conversation through the speech and model providers you choose, and calls your tools when the assistant needs them. When the call ends, you have a call record to inspect.

Meet **Avenford Insurance**, the fictional insurer we’ll build for throughout the guide. Jordan calls after a car accident. At first, one assistant can greet Jordan and explain what information to prepare. As you add tools and specialist assistants, the same service can verify Jordan’s identity, take the claim, answer policy questions, and report how the call went.

## Take a quick Dashboard tour

If you haven’t connected your organization yet, start with [Getting started](../getting-started.md). Then take five minutes in your Vapi Dashboard. Open **Assistants**, **Tools**, and **Squads** to see where you’ll build. Find **Logs → Calls** for individual call records and look for **Boards** and **Monitoring** under **Observe** to see where you’ll check how your assistants are doing over time.

## The platform ontology

Think of the next two diagrams as a map you can come back to. You’ll meet each piece when Jordan’s call needs it.

Start with an **assistant**. It defines how the conversation works. Give it **tools** when it needs to take an action, or put it in a **squad** when several assistants need to work together. Structured outputs help you capture what happened. Evals and Simulations let you test an assistant or squad separately.

```mermaid
flowchart LR
  Assistant[Assistant]
  Tool[Tool]
  Squad[Squad]
  Output[Structured output definition]

  Assistant -->|can use| Tool
  Squad -->|groups one or more| Assistant
  Assistant -->|links to one or more| Output

  Eval[Eval definition] --> EvalRun[Eval run]
  Simulation[Simulation definition] --> SimulationRun[Simulation run]
  EvalRun -. evaluates .-> Target[Assistant or squad]
  SimulationRun -. simulates .-> Target
```

Here’s how to read the map as you build:

- An assistant can use one or more tools.
- Assistants in a squad can hand off to each other. [Squads and handoffs](./04-squads)
- A structured output definition can be linked to an assistant and reused by multiple assistants. It is not attached to a squad or a tool.
- An Eval or Simulation is defined separately, then run against an assistant or squad. It is not an assistant configuration component.

You’ll see these pieces come together in a call. Start with how it reaches Vapi and where Vapi gets the settings it runs with.

## What happens during a conversation

When Jordan dials Avenford’s Vapi number, that’s an **inbound** call. If Avenford’s application calls Jordan back, that’s **outbound**. Your application can also start a browser call or create a call with WebSocket transport. Vapi also supports text conversations through chat, which has its own request shape.

For a call your application starts with `POST /call`, the request supplies the assistant or squad. For an inbound phone call, Vapi can use an assistant or squad already assigned to the number. If the number uses dynamic routing, Vapi sends an `assistant-request` webhook to ask your server what should answer. That lookup happens when a call comes in through phone routing. A call your app creates over WebSocket already gets its configuration from the request. [Create Call](https://docs.vapi.ai/api-reference/calls/create) · [Inbound assistant requests](https://docs.vapi.ai/server-url/events#retrieving-assistants) · [Chapter 5: Phone numbers and telephony](./05-phone-numbers-and-telephony.md#choose-who-answers-when-the-call-arrives)

### Saved, overridden, or transient configuration

Imagine Avenford adds a voice call to its claims website. The application creates the call with `POST /call` and uses WebSocket for audio. Here’s how the same call could get its assistant settings three ways.

**Use a saved assistant.** A saved assistant is a reusable resource in your Vapi organization. Pass its `assistantId` to use the configuration you already set up. This request tells Vapi which assistant to run and how the application will connect its audio.

```json
{
  "assistantId": "YOUR_AVENFORD_ASSISTANT_ID",
  "transport": {
    "provider": "vapi.websocket",
    "audioFormat": { "format": "pcm_s16le", "container": "raw", "sampleRate": 16000 }
  }
}
```

In the next two examples, keep the same `transport` in the request. The snippets show only the assistant settings that change. [WebSocket transport](https://docs.vapi.ai/calls/websocket-transport)

**Use the saved assistant with an override.** Suppose someone calls from the claims page and you want to open with a question about the incident. Keep the same `assistantId` and send `assistantOverrides.firstMessage` alongside it.

```json
{
  "assistantId": "YOUR_AVENFORD_ASSISTANT_ID",
  "assistantOverrides": {
    "firstMessage": "Thanks for calling Avenford from the claims page. What happened?"
  }
}
```

For an assistant configured to speak that fixed greeting first, Jordan hears the claims greeting on this call. The rest of the saved configuration still applies, and the next call without an override uses the standard greeting. If you override a more complex setting, such as a model with a different provider, check how the object is replaced or merged. You’ll see another way to personalize the greeting in [Chapter 2: Liquid variables](./02-assistants.md#liquid-variables). [Assistant overrides](https://docs.vapi.ai/assistants/assistant-overrides)

**Supply a transient assistant.** If Avenford’s application builds the assistant configuration itself, send that object directly under `assistant`. Leave out `assistantId`. Vapi runs the configuration for this call without creating a reusable assistant in the organization. Here’s a small inline example showing the greeting and model instructions.

```json
{
  "assistant": {
    "firstMessage": "Thanks for calling Avenford. How can I help?",
    "firstMessageMode": "assistant-speaks-first",
    "model": {
      "provider": "openai",
      "model": "gpt-5.6-luna",
      "messages": [
        { "role": "system", "content": "Help callers start a claim. Ask one question at a time." }
      ]
    }
  }
}
```

When you build your own transient assistant, include the settings it needs to run, such as the transcriber and voice you want it to use. Chapter 2 shows how those pieces fit together. [Transient and saved configurations](https://docs.vapi.ai/assistants/concepts/transient-vs-permanent-configurations)

Look under **Assistants**, **Squads**, or **Tools** in the Dashboard and you’ll see the reusable resources saved in your organization. After Jordan’s call with a different greeting, the saved assistant still shows its standard greeting. If you send the assistant inline, it runs for that call and leaves no reusable assistant to open or edit afterward. To see which greeting Jordan actually heard, open the call under **Logs → Calls** and check the available transcript or recording. [Call logs](https://docs.vapi.ai/observability/logs/call-logs)

The same distinction applies to testing. If you supply a Simulation’s scenario and tester inline, look in the run history afterward for the result. The inline configuration doesn’t become a saved Simulation you can select for a future run. [Advanced Simulations](https://docs.vapi.ai/observability/simulations-advanced)

Here’s how those choices fit into call setup. The inbound webhook response can supply an ID, an ID with overrides, or an inline configuration. When a number already points to a saved assistant or squad, Vapi can use that route directly.

```mermaid
flowchart TD
  Inbound[Inbound phone call] --> Route{Phone number routing}
  Route -->|Fixed route| Saved[Saved configuration by ID]
  Route -->|Dynamic route| Hook[assistant-request to your server]
  App[App starts a call: outbound, WebRTC, or WebSocket] --> Request[Create Call request]
  Hook --> Source{Configuration supplied}
  Request --> Source
  Source -->|ID| Saved
  Source -->|ID and overrides| Overrides[Saved configuration with overrides]
  Source -->|Inline object| Transient[Transient configuration]

  Saved --> Run[Call runs]
  Overrides --> Run
  Transient --> Run
  Run --> Finish[Call ends]
  Finish --> Record[Call record and configured artifacts]
  Finish --> Extract[Configured structured outputs run]
  Extract --> Results[Structured output results]
  Record --> Boards[Boards]
  Results --> Boards
  Record --> Monitoring[Monitoring]
  Results -. where configured .-> Monitoring
```

Here are a few names you’ll see in the call diagram:

| Term | What it means here |
| --- | --- |
| WebRTC | The browser audio connection for a web call. You’ll try a browser call with **Talk** in Chapter 2. |
| Call artifacts | Material you can review after a call, such as a recording, transcript, or logs, depending on the configuration. |
| Structured output | A result pulled from the call in a shape you define, such as whether Jordan reached intake. |
| Boards | Vapi’s reporting views for spotting trends across calls. |
| Monitoring | Scheduled checks that can flag when call data crosses a threshold you set. |

To test how an assistant handles a situation before you put it on a live call, run an **Eval** to check a particular decision or a **Simulation** to test a whole conversation. You’ll try both in Chapter 6.

If you need to call a whole contact list, use a Campaign. It schedules related calls with an assistant or squad through the same outbound path shown above. [Outbound campaigns](https://docs.vapi.ai/outbound-campaigns/overview)

### Where you’ll see the same pattern again

Think of an ID as “reuse something I’ve already saved,” an inline object as “use this definition for this operation,” and an override as “change these settings in this context.” You’ll see these choices across the call and testing APIs. Each operation defines which choices it accepts.

| What you’re configuring | Where the pattern shows up |
| --- | --- |
| Squads | Create a call with `squadId` or with an inline `squad`. Use `squadOverrides` to change member settings for that call. Squad members themselves can reference a saved assistant or define one inline. [Create Call](https://docs.vapi.ai/api-reference/calls/create) · [Chapter 4: Squads](./04-squads.md) |
| Tools and structured outputs | Attach saved tools by `model.toolIds` or define them in `model.tools`. For post-call extraction, use `artifactPlan.structuredOutputIds` for saved definitions or `artifactPlan.structuredOutputs` for inline definitions. [Create Assistant](https://docs.vapi.ai/api-reference/assistants/create) |
| Evals | Run a saved test by `evalId` or send an inline `eval`. The target assistant or squad can also be saved or inline. For an assistant target, `target.assistantOverrides` can set options for the run. [Create Eval Run](https://docs.vapi.ai/api-reference/eval/eval-controller-run) |
| Simulations | A run can reference a saved simulation or supply its scenario and tester personality inline. It can target a saved or inline assistant or squad. Use a scenario’s `targetOverrides` to set options for the simulated conversation. [Advanced Simulations](https://docs.vapi.ai/observability/simulations-advanced) |

Phone numbers, Boards, and Monitoring each have their own configuration. Start with the operation you’re calling and look for the specific ID, inline object, and override fields it supports.

### Pick the next piece to build

Trace Jordan’s first call before you create anything. Jordan speaks to an assistant, the assistant collects the accident details, and the call ends. You can try that whole exchange in a browser with one saved assistant. Then add one capability at a time and check the piece you just changed.

| What the caller or team needs | What you’ll add |
| --- | --- |
| “Help me report what happened.” | An assistant with instructions, a transcriber, and a voice. |
| “Can you look up my claim?” | A tool that calls Avenford’s backend and gives the assistant a result. |
| “I also have a question about my policy.” | A handoff to a specialist, with enough context to keep going. |
| “What number should I dial?” | An inbound number routed to the assistant or squad. |
| “Did Jordan get through intake?” | A structured output for the outcome and a test you can run again before the next release. |

Once you’ve found your way around, [build Jordan’s first assistant in Chapter 2](./02-assistants.md). You’ll map the call you just traced to the settings that make it work.

## Check your understanding

<ChapterQuiz :chapter="1" />

## Further documentation

### Core objects

- [Assistants](https://docs.vapi.ai/assistants/quickstart)
- [Squads](https://docs.vapi.ai/squads)
- [Tools](https://docs.vapi.ai/tools)
- [Structured outputs](https://docs.vapi.ai/assistants/structured-outputs)

### Calls and configuration

- [Create a call](https://docs.vapi.ai/api-reference/calls/create)
- [Phone calls](https://docs.vapi.ai/quickstart/phone)
- [WebSocket transport](https://docs.vapi.ai/calls/websocket-transport)
- [Transient vs. permanent configurations](https://docs.vapi.ai/assistants/concepts/transient-vs-permanent-configurations)
- [Assistant overrides](https://docs.vapi.ai/assistants/assistant-overrides)
- [Call logs](https://docs.vapi.ai/observability/logs/call-logs)

### Evaluation and observability

- [Evals](https://docs.vapi.ai/test/voice-testing)
- [Simulations](https://docs.vapi.ai/observability/simulations-overview)
- [Boards](https://docs.vapi.ai/observability/boards-quickstart)
- [Monitoring](https://docs.vapi.ai/observability/monitoring-quickstart)
