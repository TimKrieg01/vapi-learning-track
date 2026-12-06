# Chapter 2: Assistants

Avenford starts with one assistant that greets Jordan and explains how to file a claim. Its configuration determines what it says, how it listens, and what it can do during the call.

## Assistant overview and ontology

An assistant is the configuration Vapi uses to run a conversation. It brings together the language model (LLM), instructions, tools, speech recognition, and voice. In a common *cascaded* setup, the transcriber turns the caller's audio into text, the LLM uses that text and the assistant's instructions to decide what to do, and a voice provider speaks the response. A tool gives the LLM a way to take an action, such as calling an API or transferring the call.

```mermaid
flowchart LR
  AudioIn[Caller speech] --> Transcriber[Transcriber / STT]
  Transcriber --> Model[Language model / LLM]
  Prompt[System prompt] --> Model
  Model <-->|invokes| Tools[Tools]
  Model --> Voice[Voice / TTS]
  Voice --> AudioOut[Spoken response]
```

This pipeline is a useful starting mental model, but it is not the only one. Speech-to-speech models work directly with audio and can still take turns: the caller speaks, the model responds, and then the caller takes another turn. GPT Live is a full-duplex option that can keep listening while it speaks, so it can react to an interruption or a new detail during its response. The audio path changes, while the assistant still has a role, instructions, and possible tools. See [GPT Live](https://docs.vapi.ai/gpt-live/overview) for its model-specific behavior and constraints.

## Core conversation configuration

The main conversation settings are the system prompt, model, transcriber, voice, tools, first message, and first-message mode. The JSON snippets in this chapter are partial examples of the settings being discussed. Each linked reference covers the available fields and values. In the Dashboard, **View Configuration** shows the JSON behind the settings.

- **System prompt:** Describes the assistant's role, goals, boundaries, and how it should use its tools. It guides the language model throughout the conversation; it is not the spoken greeting.
- **Model (LLM):** Interprets the conversation, follows the prompt, and decides what to say or whether to invoke a tool. Provider and model choice affect capability, response style, latency, and cost.
- **Transcriber:** Converts caller audio into text for a cascaded voice pipeline. A provider may expose additional controls for language, vocabulary, formatting, and end-of-turn detection.
- **Voice:** Speaks the assistant's response. Voice providers offer different voices and synthesis controls; availability and supported settings vary by provider.
- **Tools** let the assistant take actions or retrieve information. The LLM uses each tool's name and description to decide when to call it. Define a tool inline in `model.tools` or attach a saved, reusable tool by ID in `model.toolIds`. For a saved tool, the assistant can follow **Latest** or pin a specific published version. [Chapter 3: Tools](./03-tools.md#tool-versioning)
- **First message and first-message mode:** The first message is the assistant's opening. The mode controls whether the assistant says it first or waits for the caller to speak. This changes the opening turn, not the content of the system prompt.

### First message and first-message mode

`firstMessage` supplies the text for a fixed greeting. In this assistant configuration fragment, `firstMessageMode` makes the assistant speak that greeting when the conversation opens.

```json
{
  "firstMessage": "Thanks for calling. How can I help?",
  "firstMessageMode": "assistant-speaks-first"
}
```

`assistant-waits-for-user` gives the caller the first turn. `assistant-speaks-first-with-model-generated-message` gives the assistant the first turn and generates the opening from the conversation context. [Create Assistant API](https://docs.vapi.ai/api-reference/assistants/create)

`firstMessageInterruptionsEnabled` controls whether the caller can interrupt the assistant's opening message. Later turns use the stop speaking plan. [Create Assistant API](https://docs.vapi.ai/api-reference/assistants/create)

### Liquid variables

Avenford can use the same saved assistant to greet different callers by name. Liquid fills the prompt or first message with values available for that call. Here is the greeting template:

```liquid
Hello, {{ firstName }}.
```

A call creation request for a saved assistant supplies custom values through `assistantOverrides.variableValues` before the first turn. With the following request fragment, Vapi renders the greeting as “Hello, Jordan.”

```json
{
  "assistantOverrides": {
    "variableValues": { "firstName": "Jordan" }
  }
}
```

For inbound calls that use dynamic routing, the phone number's `assistant-request` webhook lets the server look up the caller and return an assistant selection together with `assistantOverrides.variableValues`. [Dynamic variables](https://docs.vapi.ai/assistants/dynamic-variables#using-dynamic-variables-in-a-phone-call) · [Chapter 5: Phone numbers and telephony](./05-phone-numbers-and-telephony.md)

### Speech quality and resilience

If background traffic makes Jordan hard to hear, denoising can help isolate the caller’s speech. If the primary transcriber or voice service fails, a fallback can keep the conversation going. For multilingual calls, choose fallbacks that cover the same languages. [Denoising](https://docs.vapi.ai/documentation/assistants/conversation-behavior/background-speech-denoising) · [Transcriber fallback](https://docs.vapi.ai/customization/transcriber-fallback-plan) · [Voice fallback](https://docs.vapi.ai/voice-fallback-plan)

### Artifact plan

When Jordan hangs up, the artifact plan governs what Vapi retains or extracts. A recording captures what actually played, a transcript captures the conversation as text, and logs help trace events such as tool calls. Structured output definitions select which outcomes to extract, such as whether Jordan reached claims intake. [Call artifact options](https://docs.vapi.ai/assistants/call-recording#artifact-plan-options) · [Chapter 6](./06-structured-outputs-evaluation-and-observability.md)

<AssistantApply config="/resources/assistants/learning-track-simple.json" label="Avenford FNOL assistant with Vapi endpointing" />

## Transcription and turn-taking

Voice activity detection (VAD) detects when speech starts or pauses. Endpointing decides whether the caller has finished their turn. Three common ways to make that decision are the transcriber's native signal, Vapi's transcript timing rules, and LiveKit's turn detector. [Endpointing decision order](https://docs.vapi.ai/customization/voice-pipeline-configuration#start-speaking-process)

### Which endpointing takes effect?

- **Smart Endpointing is Off.** In the configuration, `startSpeakingPlan.smartEndpointingPlan` is omitted. Vapi uses native end-of-turn detection if the selected transcriber model supports it. Deepgram Flux is one example. Its confidence threshold and timeout are provider settings under `transcriber`. Without a native signal, Vapi falls back to transcript timing rules.
- **The plan sets `provider: "vapi"`.** Vapi explicitly uses transcript timing. If Jordan pauses halfway through reading a claim reference, a longer number timeout can give them time to finish. Matching custom endpointing rules take priority over the default transcript timers when the native signal is out of use.
- **The plan sets `provider: "livekit"`.** For an English conversation, LiveKit scores how likely it is that Jordan finished speaking. Its `waitFunction` turns that score into a wait in milliseconds. For example, `800 - 600 * x` waits 800 ms at a score of 0 and 200 ms at 1.

[Endpointing decision order and configuration](https://docs.vapi.ai/customization/voice-pipeline-configuration#start-speaking-process)

Try either endpointing configuration on the assistant above:

<AssistantApply config="/resources/assistants/learning-track-livekit.json" label="LiveKit smart endpointing" :requires-starter="true" />
<AssistantApply config="/resources/assistants/learning-track-deepgram-flux.json" label="Deepgram Flux endpointing" :requires-starter="true" />

### Interruption detection

The **Stop Speaking Plan** decides when the assistant yields while it is already speaking. Set `numWords` to require recognized words. Set it to `0` to also use voice activity, with `voiceSeconds` setting the speech duration threshold. After an interruption, `backoffSeconds` gives the caller time to continue before the assistant speaks again. Punctuation timing belongs to the Start Speaking Plan and applies when transcript-based endpointing is active. [Stop speaking plan](https://docs.vapi.ai/customization/voice-pipeline-configuration#stop-speaking-plan)

The stop speaking plan accepts two configurable arrays of strings. `interruptionPhrases` lists words or phrases that make the assistant stop immediately. `acknowledgementPhrases` lists words or phrases the caller can say while the assistant continues speaking. Each assistant can define its own entries, including multiword phrases and expressions callers use in the conversation's language. “Hold on” and “uh-huh” are example entries. The sample also uses a two-word threshold for other speech and a one-second backoff after an interruption. [Interruption evaluation](https://docs.vapi.ai/customization/voice-pipeline-configuration#interruption-evaluation)

```json
{
  "stopSpeakingPlan": {
    "numWords": 2,
    "backoffSeconds": 1,
    "interruptionPhrases": ["stop", "hold on"],
    "acknowledgementPhrases": ["okay", "uh-huh"]
  }
}
```

### Assistant speech in conversation history

The top-level `modelOutputInMessagesEnabled` field controls how assistant turns are written into the history used by the model. In a cascaded pipeline, the default (`false`) uses a transcription of the assistant's spoken audio. With `true`, Vapi uses the model's generated text directly. Generated text preserves the exact wording and avoids speech recognition errors, while the audio transcript better reflects how much of a response was played before an interruption. [Create Assistant API](https://docs.vapi.ai/api-reference/assistants/create)

For example, the model generates “I found your claim. Your reference is CL-4821.” The caller interrupts after the first sentence. With the default, the next model turn can see from the assistant's transcribed message that the reference was still unsaid. With generated text in history, the full response can appear in the model's context even though playback stopped before the reference.

## Compliance and input safety

Decide which calls Avenford should record and how to ask for consent. Vapi’s recording consent plan supports an explicit verbal response or a stay-on-the-line notice. Input filters can screen transcripts, while the backend still performs identity verification and authorization for protected tools. [Recording consent](https://docs.vapi.ai/security-and-privacy/recording-consent-plan) · [Assistant input filters](https://docs.vapi.ai/api-reference/assistants/create) · [Tool trust boundaries](./03-tools.md#trust-boundaries-for-tool-inputs)

## Webhook server and live call control

A webhook is a message from Vapi to Avenford’s server. The assistant’s `server.url` and `serverMessages` can subscribe to events such as `end-of-call-report` for reporting. Some webhooks ask for an immediate decision. A `transfer-destination-request`, for example, can ask the backend which phone queue should take the call. Web applications can subscribe to client events through `clientMessages`. [Server events](https://docs.vapi.ai/server-url/events) · [Client events](https://docs.vapi.ai/api-reference/webhooks/client-message)

### Live listening and call control

Live call control goes the other way. If the claims system returns a reference while Jordan is still on the line, Avenford’s backend can use the active call’s control URL to ask the assistant to say it. The listen URL is available separately for streaming live audio when configured. [Live call control](https://docs.vapi.ai/calls/call-features) · [Live listening](https://docs.vapi.ai/calls/call-listen)

## Assistant hooks

Assistant hooks define an event, optional conditions, and actions to take during a call. Actions can include speaking a message or running a tool. This makes hooks useful for event-driven behavior that should happen predictably, without asking the language model to decide whether to do it.

Idle messages use the `customer.speech.timeout` hook. Its options control the silence timeout and maximum number of prompts, and its actions control what the assistant says. The Dashboard's **Advanced → Messaging** section includes preset messages. For example, Avenford can give Jordan more time to find the paperwork with a prompt after 12 seconds of silence, up to twice per call. [Idle message configuration](https://docs.vapi.ai/assistants/idle-messages#configuration)

```json
{
  "hooks": [
    {
      "on": "customer.speech.timeout",
      "options": { "timeoutSeconds": 12, "triggerMaxCount": 2 },
      "do": [{ "type": "say", "exact": "Would you like more time?" }]
    }
  ]
}
```

For error recovery, a `call.ending` hook can filter on `call.endedReason` to run only on a pipeline error. Its ordered actions can play a brief message and then attempt a transfer to support. [Pipeline error hook example](https://docs.vapi.ai/assistants/assistant-hooks#example-combine-actions-on-pipeline-error)

## Versions and traffic splitting

Publishing creates a numbered snapshot of the assistant configuration. Avenford can publish a candidate greeting and use traffic splitting to send some new calls to it while most keep using the stable version. With **Follow latest**, new calls use the current published version. With an explicit split, publishing another version leaves the split in place until it changes. Moving traffic back to the stable version rolls back routing. Restoring from version history creates a new version using the earlier configuration. [Version history](https://docs.vapi.ai/assistants/versioning/versioning-assistants#view-version-history) · [Traffic splitting](https://docs.vapi.ai/assistants/versioning/traffic-splitting)

```mermaid
flowchart TD
  Call[New call] --> Assistant[Saved assistant ID]
  Assistant --> Mode{Which routing mode is configured?}
  Mode -->|Follow latest| Latest[100% to the current published version]
  Mode -->|Explicit split| Split[Use the configured weights]
  Split -->|90% of new calls| Stable[v3: stable greeting]
  Split -->|10% of new calls| Candidate[v4: candidate greeting]
```

## Further documentation

- [Assistant quickstart](https://docs.vapi.ai/assistants/quickstart)
- [Model providers](https://docs.vapi.ai/providers/model/overview)
- [Transcriber providers](https://docs.vapi.ai/providers/transcriber/overview)
- [Voice providers](https://docs.vapi.ai/providers/voice/overview)
- [Chapter 3: Tools](./03-tools.md)
- [Dynamic variables](https://docs.vapi.ai/assistants/dynamic-variables)

## Check your understanding

<ChapterQuiz :chapter="2" />
