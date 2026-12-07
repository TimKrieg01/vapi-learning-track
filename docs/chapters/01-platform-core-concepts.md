# Chapter 1: Platform core concepts and ontology

What has to happen between a caller saying hello and an assistant helping them? Start with one call and follow it through Vapi. You’ll meet the pieces you’ll use in later chapters and see where to look when you’re ready to configure them.

Vapi connects callers to the assistant you configure. It runs the conversation through your chosen speech and model providers, calls your tools when the assistant needs them, and gives you a call record to inspect afterward. You decide what the assistant should do and which systems it can use.

Meet **Avenford Insurance**, the fictional insurer we’ll build for throughout the guide. Jordan calls after a car accident. At first, one assistant can greet Jordan and explain what information to prepare. As you add tools and specialist assistants, the same service can verify Jordan’s identity, take the claim, answer policy questions, and report how the call went.

## Take a quick Dashboard tour

If you haven’t connected your demo organization yet, start with [Getting started](../getting-started.md). Then take five minutes in your Vapi Dashboard. Open **Assistants**, **Tools**, and **Squads** to see where you’ll build. Find **Logs → Calls** for individual call records and look for **Boards** and **Monitoring** under **Observe** to see where you’ll check how your assistants are doing over time. An empty demo organization is a good starting point. You’ll see these areas fill in as you work through the track.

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

These relationships apply whether you save the configuration in Vapi or supply it inline for one operation.

## What happens during a conversation

Start with how the caller gets in. A customer who dials a Vapi-connected number makes an **inbound** call. If your application calls the customer, that’s **outbound**. You can also start a conversation through a web call, WebSocket audio, or chat.

Once you know how the call comes in, decide where its assistant configuration comes from. Jordan can dial the same Avenford number whether you use the saved assistant as-is, give it a different greeting just for that call, or supply a full inline configuration.

Need your server to choose who answers? On an inbound phone call, Vapi can ask your server for the assistant configuration. That lets you keep the configuration in your own application and supply it when the call arrives. [Server events: assistant request](https://docs.vapi.ai/server-url/events)

```mermaid
flowchart TD
  Inbound[Inbound phone call] --> Start[Conversation starts]
  Outbound[Outbound phone call] --> Start
  Web[Web call / WebRTC] --> Start
  Socket[WebSocket audio] --> Start
  Chat[Chat request] --> Start

  Start --> Source{Configuration source}
  Source -->|Saved in Vapi| Saved[Saved assistant or squad]
  Saved --> Apply{Overrides supplied?}
  Apply -->|No| Run[Conversation runs]
  Apply -->|Yes| Overrides[Apply per-operation overrides]
  Source -->|Supplied inline| Transient[Transient assistant or squad]

  Overrides --> Run
  Transient --> Run
  Run --> Finish[Conversation ends]
  Finish --> Record[Call or conversation record and artifacts]
  Finish --> Extract[Linked structured outputs run]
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

> Think of a saved assistant or squad as a configuration you can reuse. A transient one lives inline for a single operation. An override changes the configuration for that operation while keeping the saved resource available for future calls. On an inbound call, your own server can also supply the configuration when Vapi asks for it.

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
