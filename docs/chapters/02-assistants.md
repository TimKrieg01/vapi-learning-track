# Chapter 2: Assistants

Avenford starts with one assistant that greets Jordan and explains how to file a claim. Its configuration determines what it says, how it listens, and what it can do during the call.

## How voice assistants hold a conversation

A conversation moves in **turns**. The caller says something, the assistant responds, and either can pause or interrupt. **Turn-taking** is how the assistant decides when to listen, when to respond, and when to yield.

In a **cascaded** assistant, a transcriber converts the caller’s audio to text, a language model (LLM) generates a reply, and text-to-speech (TTS) turns it into audio. The walkthrough in this chapter uses this pipeline.

```mermaid
flowchart LR
  AudioIn[Caller speech] --> Transcriber[Transcriber / STT]
  Transcriber --> Model[Language model / LLM]
  Prompt[System prompt] --> Model
  Model <-->|invokes| Tools[Tools]
  Model --> Voice[Voice / TTS]
  Voice --> AudioOut[Spoken response]
```

A **speech-to-speech** model takes audio in and generates audio directly. In Vapi, **GPT Live** can keep listening while it speaks, so it can react if the caller interrupts or adds a detail. [GPT Live](https://docs.vapi.ai/gpt-live/overview)

## Assistant overview and ontology

An assistant is the configuration Vapi uses to run a conversation. It defines the assistant’s instructions and model, how speech is handled, and which tools it can use. A tool lets the assistant take an action, such as looking up a policy or transferring the call.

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

### Create your first assistant

Let’s create the **Avenford FNOL assistant**. It handles the first notice of loss (FNOL) conversation for a fictional motor or home claim. It asks what happened and summarizes what it heard. This starter has no tools attached, so it can practice intake without filing a claim or looking up a policy.

<AssistantApply config="/resources/assistants/learning-track-simple.json" label="Avenford FNOL assistant" />

Once the configuration is applied, sign in to the [Vapi Dashboard](https://dashboard.vapi.ai/assistants), open **Avenford FNOL Assistant** in the same organization, and start a test call. Tell it you’re reporting a fictional car accident and answer a couple of questions. End the call when you’re ready to try the same exchange with different endpointing settings.

## Transcription and turn-taking

**Voice activity detection** (VAD) detects when speech starts or pauses. **Endpointing** decides whether the caller has finished their turn. In the cascaded examples below, that decision sends the transcript to the LLM. Waiting longer at this step adds to the silence the caller hears. Transcription, model generation, speech synthesis, and network transport also contribute to the gap before the reply. [Voice-to-voice latency](https://docs.vapi.ai/assistants/model-intelligence/understanding-latency)

### Turn-taking with a fixed silence timer

The assistant asks if the caller is ready. The caller says “Okay,” and the assistant asks for their policy number. In this example, a simple timer treats half a second of silence as the end of either turn. Bars show when speech or processing is happening. Diamonds mark when the transcript goes to the LLM. Times are illustrative, and the diagrams simplify how generation and synthesis can overlap.

```mermaid
gantt
    accTitle: Two caller turns with a fixed silence timer
    accDescr: The assistant waits half a second after Okay and again after one two. It starts asking the caller to repeat while they are still saying three four.
    dateFormat HH:mm:ss.SSS
    axisFormat %Ss
    tickInterval 1second
    section “Okay”
    Caller says “Okay”       :done, 00:00:00.000, 00:00:00.300
    End of turn              :milestone, 00:00:00.800, 0ms
    LLM generation           :00:00:00.800, 00:00:01.100
    Speech synthesis         :00:00:01.100, 00:00:01.300
    Assistant asks for policy number :active, 00:00:01.300, 00:00:02.800
    section Policy number
    “My policy number is A B” :done, 00:00:03.200, 00:00:04.200
    “One two”                 :done, 00:00:04.500, 00:00:05.000
    “Three four”              :done, 00:00:05.800, 00:00:06.400
    Premature end of turn     :crit, milestone, 00:00:05.500, 0ms
    LLM gets “A B one two”   :00:00:05.500, 00:00:05.800
    Speech synthesis         :00:00:05.800, 00:00:06.000
    Assistant asks caller to repeat :crit, 00:00:06.000, 00:00:08.500
```

The pause after “one two” lasts longer than the timer. The LLM gets an incomplete number, and the assistant starts asking the caller to repeat it while they’re still saying “three four.”

### Turn-taking that uses context

The caller uses the same words and pauses. A turn detector that considers what was said can recognize “Okay” as a complete reply and give the caller more time when the policy number sounds unfinished.

```mermaid
gantt
    accTitle: Two caller turns with context-aware endpointing
    accDescr: The assistant responds promptly to Okay and waits through both pauses in the policy number. The model receives all six characters before replying.
    dateFormat HH:mm:ss.SSS
    axisFormat %Ss
    tickInterval 1second
    section “Okay”
    Caller says “Okay”       :done, 00:00:00.000, 00:00:00.300
    End of turn              :milestone, 00:00:00.500, 0ms
    LLM generation           :00:00:00.500, 00:00:00.800
    Speech synthesis         :00:00:00.800, 00:00:01.000
    Assistant asks for policy number :active, 00:00:01.000, 00:00:02.500
    section Policy number
    “My policy number is A B” :done, 00:00:03.200, 00:00:04.200
    “One two”                 :done, 00:00:04.500, 00:00:05.000
    “Three four”              :done, 00:00:05.800, 00:00:06.400
    End of turn               :milestone, 00:00:06.900, 0ms
    LLM gets “A B one two three four” :00:00:06.900, 00:00:07.200
    Speech synthesis          :00:00:07.200, 00:00:07.400
    Assistant reads back the number :active, 00:00:07.400, 00:00:08.500
```

After “three four,” the assistant leaves room for more digits before responding. That small wait gives the caller time to finish the number in one turn.

### Configure turn-taking in Vapi

The **Start Speaking Plan** is `startSpeakingPlan` in the assistant API. It has two settings to distinguish. `smartEndpointingPlan` selects the endpointing approach. `transcriptionEndpointingPlan` supplies the timers for Vapi’s transcript heuristics when those heuristics are in use.

- **Vapi** (`smartEndpointingPlan.provider: "vapi"`) selects transcript heuristics even when the transcriber has its own end-of-turn detector. If you omit the transcription plan, Vapi uses its default timers.
- **LiveKit** uses a turn detector for English conversations. A **custom endpointing server** lets your application return its own wait time.
- **Off** leaves `smartEndpointingPlan` out of the config. Vapi’s documented decision order gives a transcriber with built-in end-of-turn detection, such as Deepgram Flux, priority even if you provide a `transcriptionEndpointingPlan`. Without a built-in end-of-turn signal, Vapi can use the transcript heuristics.

VAD detects speech activity in the pipeline. The fixed silence timer in the diagram is a simplified example of what you could build from that signal. [Endpointing decision order](https://docs.vapi.ai/customization/voice-pipeline-configuration#start-speaking-process)

### 1. Hear the Vapi baseline

The starter selects Vapi and leaves `transcriptionEndpointingPlan` unset. Vapi checks the latest transcript in this order and uses the first matching timer.

| What Vapi sees | Setting | Default wait |
| --- | --- | ---: |
| The transcript ends in a number | `onNumberSeconds` | 0.5 s |
| Punctuation is detected | `onPunctuationSeconds` | 0.1 s |
| No punctuation is detected | `onNoPunctuationSeconds` | 1.5 s |

As new partial transcripts arrive, the heuristic reevaluates which timer applies to the latest text. If the caller pauses after “one two” and the transcript ends in a number, the number timer can expire before they continue. These rules use surface cues in the transcript. They have no way to tell whether a policy number is complete. [Vapi heuristic endpointing](https://docs.vapi.ai/customization/voice-pipeline-configuration#vapi-heuristic-endpointing)

Start another test call in the Dashboard. Say **“My policy number is A B one two … three four.”** Read it naturally, with a short pause after “two” as if you were checking the next digits. Listen for whether the assistant starts responding before “three four.” On another turn, answer a question with a quick **“Okay”** and notice how long it takes to respond. Keep those two timings in mind for the next calls.

#### Tune one timer and check the call logs

Keep the provider set to Vapi. In **Advanced → Start Speaking Plan**, try setting **On Punctuation Seconds** to **0.5**. The equivalent assistant API fragment is below. The other two values stay at their defaults so you can compare calls with just one timing change.

```json
{
  "startSpeakingPlan": {
    "smartEndpointingPlan": { "provider": "vapi" },
    "transcriptionEndpointingPlan": {
      "onNumberSeconds": 0.5,
      "onPunctuationSeconds": 0.5,
      "onNoPunctuationSeconds": 1.5
    }
  }
}
```

Publish the change and make a fresh test call. Say a short sentence such as “I’m ready.” Open that call under **Logs → Calls**. If detailed pipeline logs are available, compare the timestamp of the last relevant transcript update with the start of the model turn. When the punctuation rule wins, look for roughly **500 ms** before the turn starts. The audible reply comes later because the model and voice still have work to do. [Call logs](https://docs.vapi.ai/observability/logs/call-logs) · [Voice-to-voice latency](https://docs.vapi.ai/assistants/model-intelligence/understanding-latency)

To give callers more time between digits, increase `onNumberSeconds`. To respond sooner to speech that comes through without punctuation, lower `onNoPunctuationSeconds`. Try one change at a time, then restore the starter’s timing before moving on.

### 2. Try LiveKit and adjust the wait

End the call and apply LiveKit to the same assistant. LiveKit uses conversational context to estimate whether the caller has finished. Its `waitFunction` converts that estimate into a wait in milliseconds. Use English for this comparison because Vapi’s LiveKit endpointing supports English conversations. [LiveKit’s wait function](https://docs.vapi.ai/customization/voice-pipeline-configuration#livekits-wait-function)

<AssistantApply config="/resources/assistants/learning-track-livekit.json" label="LiveKit smart endpointing" :requires-starter="true" />

Return to the assistant in the Dashboard and start a fresh test call. Repeat **“My policy number is A B one two … three four”** with the same pause, then try **“Okay”** again. Did it wait for the full number? Did the short reply still feel quick?

Now open **Advanced → Start Speaking Plan** in the Dashboard. Add `300 +` in front of the current **Wait Function** to give the caller an extra 300 milliseconds. Publish the change and repeat both phrases in a fresh call. Listen for whether the extra time helps with the number and how it changes the response to “Okay.”

### 3. Let Deepgram Flux detect the end of the turn

End the call and apply Deepgram Flux endpointing. This configuration turns off the separate smart endpointing plan so Flux can use its built-in end-of-turn detection. Flux considers the audio and what was said together. Its `eotThreshold` controls how confident it must be to end a turn, and `eotTimeoutMs` caps how long it can wait. [Deepgram Flux configuration](https://docs.vapi.ai/customization/voice-pipeline-configuration#deepgram-flux-configuration)

<AssistantApply config="/resources/assistants/learning-track-deepgram-flux.json" label="Deepgram Flux endpointing" :requires-starter="true" />

Go back to the Dashboard and start a new test call. Repeat the policy number and the quick **“Okay”** at the same pace. Compare where the assistant starts responding in each call. If all three handle the number, try a slightly longer pause in each configuration and see where the behavior starts to differ.

### 4. Use your own endpointing server

If your workflow needs its own turn-taking logic, Vapi can send the current transcript to a custom endpointing server. The server returns `timeoutSeconds`, which tells Vapi how long to wait before treating the turn as complete. For example, the server could allow a longer pause while it sees an incomplete policy number. [Custom endpointing model configuration](https://docs.vapi.ai/customization/voice-pipeline-configuration#custom-endpointing-model-configuration)

### Interruption detection

The **Stop Speaking Plan** (`stopSpeakingPlan`) decides when the assistant yields while it’s speaking. Set `numWords` to require recognized words, or set it to `0` to use voice activity and set the speech duration threshold with `voiceSeconds`. Once an interruption qualifies, Vapi clears the speech pipeline. `backoffSeconds` holds assistant audio for a moment so the caller can continue. The `user-interrupted` event can identify the interrupted LLM turn. Vapi’s public docs leave cancellation of the upstream model request unspecified. [Stop speaking process](https://docs.vapi.ai/customization/voice-pipeline-configuration#stop-speaking-process) · [User interrupted event](https://docs.vapi.ai/server-url/events#user-interrupted)

A caller can also resume **before the assistant starts speaking**. Deepgram Flux has an optional early-generation flow where `EagerEndOfTurn` lets an integration start preparing a reply and `TurnResumed` signals that it should discard the draft and keep listening. That behavior depends on how the integration handles the events. [Deepgram’s eager end-of-turn guide](https://developers.deepgram.com/docs/flux/voice-agent-eager-eot)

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
