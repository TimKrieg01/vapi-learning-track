# Chapter 1: Platform core concepts and ontology

Vapi has a broad set of capabilities, and its documentation can be difficult to navigate before you have a mental model of how the pieces relate. This chapter introduces the core objects and the lifecycle around a conversation. It is an orientation map; the linked documentation remains the source for configuration details.

Throughout the guide, we’ll follow **Avenford Insurance**, a fictional insurer building a voice service for claims and policy questions. Jordan calls Avenford after a car accident to file a claim. At first, one assistant can greet Jordan and explain what information to prepare. As Avenford adds tools and specialist assistants, the same service can verify Jordan’s identity, take the claim, answer policy questions, and report the outcome after the call.

## The platform ontology

An **assistant** is the core unit of conversation behavior. Tools give an assistant capabilities. A **squad** groups one or more assistants for a call. Structured output definitions are linked to assistants, while Evals and Simulations are test definitions that are run against an assistant or squad.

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

The relationship matters:

- An assistant can use one or more tools.
- Assistants in a squad can hand off to each other. [Squads and handoffs](./04-squads)
- A structured output definition can be linked to an assistant and reused by multiple assistants. It is not attached to a squad or a tool.
- An Eval or Simulation is defined separately, then run against an assistant or squad. It is not an assistant configuration component.

This is the object map. It applies whether the configuration is saved in Vapi or supplied inline for a particular operation.

## What happens during a conversation

A conversation can start through different connection paths. For phone calls, **inbound** means the customer calls a Vapi-connected number; **outbound** means the application initiates a call to a customer. Web calls, WebSocket audio, and chat are other ways an application can start a Vapi conversation.

The connection path and the configuration source are separate choices. Jordan can dial the same Avenford number whether Vapi uses the standard saved assistant, uses it with a greeting override, or runs a complete inline assistant configuration supplied for that call.

For inbound phone calls, Vapi can ask an application's server which assistant configuration to use. This means the application can keep its configuration outside Vapi and provide the runtime configuration when the call arrives. [Server events: assistant request](https://docs.vapi.ai/server-url/events)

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

Structured outputs analyze the conversation and produce results after it ends. Those results can support reporting in Boards and can be used in monitoring queries where configured. Monitoring evaluates selected historical call data against thresholds. Evals and Simulations are separate test workflows, not automatic steps in every customer conversation.

For large-scale outbound calling, a Campaign schedules related calls to a contact list using an assistant or squad. It uses the outbound phone-call path shown above. [Outbound campaigns](https://docs.vapi.ai/outbound-campaigns/overview)

> **Configuration note:** A saved assistant or squad is a reusable resource stored in Vapi. A transient assistant or squad is supplied inline for one operation. Overrides apply to the configuration for a particular operation without changing the saved version. In an inbound setup, an application can also keep its configuration on its own server and provide it when Vapi handles the call.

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

## Check your understanding

<ChapterQuiz :chapter="1" />

