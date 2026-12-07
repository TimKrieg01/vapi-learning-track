# Chapter 2: Assistants

Imagine Jordan calling Avenford to report a car accident. What should the assistant say first? How should it listen, and what can it do to help? In this walkthrough, you’ll build the assistant that takes that call.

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

Think of an assistant as the set of decisions you make about a call. You give it instructions, choose a model and a voice, and decide how it listens. When it needs to do something outside the conversation, like look up a policy or transfer a call, you give it a tool.

## Core conversation configuration

Let’s look at the settings you’ll reach for first. The JSON snippets zoom in on the fields we’re using so you can see exactly what each change does.

- **System prompt** gives the model its job, boundaries, and instructions for using tools. Write it for the model. Put the words the caller should hear first in `firstMessage`.
- **Model (LLM)** uses the prompt and the conversation to decide what to say or which tool to call. The model you choose affects what it can do, how it responds, how fast it is, and what it costs.
- **Transcriber** turns the caller’s audio into text in a cascaded pipeline. Depending on the provider, you can tune language, vocabulary, formatting, and end-of-turn detection.
- **Voice** gives the reply its sound. Try a few voices and check which synthesis settings your provider supports.
- **Tools** let the assistant take actions or retrieve information. The LLM uses each tool's name and description to decide when to call it. Define a tool inline in `model.tools` or attach a saved, reusable tool by ID in `model.toolIds`. For a saved tool, the assistant can follow **Latest** or pin a specific published version. [Chapter 3: Tools](./03-tools.md#tool-versioning)
- **First message and first-message mode** let you choose who goes first and what the assistant says if it opens the call.

### First message and first-message mode

Want the assistant to greet the caller as soon as the call connects? Put the greeting in `firstMessage` and set `firstMessageMode` to `assistant-speaks-first`.

```json
{
  "firstMessage": "Thanks for calling. How can I help?",
  "firstMessageMode": "assistant-speaks-first"
}
```

If you’d rather hear the caller first, use `assistant-waits-for-user`. To have the assistant open the call with a line it generates from the context, use `assistant-speaks-first-with-model-generated-message`. [Create Assistant API](https://docs.vapi.ai/api-reference/assistants/create)

Want to let someone cut in during the greeting? Set `firstMessageInterruptionsEnabled`. For the turns after that, use `stopSpeakingPlan`. [Create Assistant API](https://docs.vapi.ai/api-reference/assistants/create)

### Liquid variables

Suppose Avenford wants the same assistant to greet each caller by name. A Liquid template fills in the name from the values available on that call.

```liquid
Hello, {{ firstName }}.
```

To make that greeting say “Hello, Jordan,” pass Jordan’s name in `assistantOverrides.variableValues` when you start the call with the saved assistant.

```json
{
  "assistantOverrides": {
    "variableValues": { "firstName": "Jordan" }
  }
}
```

If Jordan calls in and your server chooses who answers, the same variables can come back in the `assistant-request` response alongside the assistant selection. [Dynamic variables](https://docs.vapi.ai/assistants/dynamic-variables#using-dynamic-variables-in-a-phone-call) · [Chapter 5: Phone numbers and telephony](./05-phone-numbers-and-telephony.md)

### Speech quality and resilience

Denoising can help isolate the caller’s speech. For example, if Jordan calls from a busy street, it can reduce the background traffic that makes their speech hard to hear. If the primary transcriber or voice service fails, a fallback can keep the conversation going. For multilingual calls, choose fallbacks that cover the same languages. [Denoising](https://docs.vapi.ai/documentation/assistants/conversation-behavior/background-speech-denoising) · [Transcriber fallback](https://docs.vapi.ai/customization/transcriber-fallback-plan) · [Voice fallback](https://docs.vapi.ai/voice-fallback-plan)

### Artifact plan

After a call, what will you want to go back and check? A recording lets you hear what played. A transcript lets you read the exchange, and logs let you trace events such as tool calls. Use the artifact plan to choose what Vapi retains or extracts. For Avenford, a structured output could tell you whether Jordan reached claims intake. [Call artifact options](https://docs.vapi.ai/assistants/call-recording#artifact-plan-options) · [Chapter 6](./06-structured-outputs-evaluation-and-observability.md)

### Create your first assistant

Let’s create the **Avenford FNOL assistant**. It handles the first notice of loss (FNOL) conversation for a fictional motor or home claim. It asks what happened and summarizes what it heard. This starter has no tools attached, so it can practice intake without filing a claim or looking up a policy.

<AssistantApply config="/resources/assistants/learning-track-simple.json" label="Avenford FNOL assistant" />

Once the configuration is applied, sign in to the [Vapi Dashboard](https://dashboard.vapi.ai/assistants), open **Avenford FNOL Assistant** in the same organization, and start a test call. Tell it you’re reporting a fictional car accident and answer a couple of questions. End the call when you’re ready to try the same exchange with different endpointing settings.

## Transcription and turn-taking

**Voice activity detection** (VAD) detects when speech starts or pauses. **Endpointing** decides whether the caller has finished their turn. In the cascaded examples below, that decision sends the transcript to the LLM. Waiting longer at this step adds to the silence the caller hears. Transcription, model generation, speech synthesis, and network transport also contribute to the gap before the reply. [Voice-to-voice latency](https://docs.vapi.ai/assistants/model-intelligence/understanding-latency)

### Turn-taking with a fixed silence timer

Imagine an assistant asks, “Ready to continue?” The caller says “Okay,” and the assistant asks for their policy number. A simple timer treats half a second of silence as the end of each turn and sends the transcript to the LLM. That works for “Okay.” What happens when the caller pauses to find the next few digits?

![Caller and assistant timeline. The fixed timer ends the policy number turn before the final two digits.](/diagrams/fixed-silence-endpointing.svg)

The pause after “one two” lasts longer than the timer. The LLM gets an incomplete number, and the assistant starts asking the caller to repeat it while they’re still saying “three four.”

### Turn-taking that uses context

Now replay that call with a detector that considers what the caller said. The words and pauses are the same. “Okay” sounds complete, so the assistant can move on quickly. “My policy number is A B one two…” sounds unfinished, so it gives the caller time to continue.

![Caller and assistant timeline. The detector waits through the pauses and the assistant reads back the complete policy number.](/diagrams/contextual-endpointing.svg)

After “three four,” the assistant waits a little in case there are more digits. Then it can read back the whole number in one go.

### Configure turn-taking in Vapi

You’ve seen how the same pause can mean two different things. In Vapi, you can tune how your assistant handles it with `startSpeakingPlan`. You have four ways to choose what decides when the caller’s turn ends.

- **Vapi** (`smartEndpointingPlan.provider: "vapi"`) uses rules based on the transcript, even if your transcriber can detect turns itself. Leave out `transcriptionEndpointingPlan` to use the default timers.
- **LiveKit** (`smartEndpointingPlan.provider: "livekit"`) uses a turn detector for English conversations.
- **Custom endpointing** (`smartEndpointingPlan.provider: "custom-endpointing-model"`) lets your server return its own wait time.
- **Off** means leaving out `smartEndpointingPlan`. If your transcriber has built-in turn detection, like Deepgram Flux, Vapi uses it first even when you’ve supplied `transcriptionEndpointingPlan`. Without a built-in signal, Vapi can use the transcript timers.

The half-second silence timer from the diagram is one way to build on VAD, which detects speech activity. The Vapi option in this list starts with the transcript rules you’ll try next. [Endpointing decision order](https://docs.vapi.ai/customization/voice-pipeline-configuration#start-speaking-process)

### 1. Hear the Vapi baseline

Start with the assistant you just built. It uses Vapi’s default timers. Read the table from top to bottom. Vapi uses the first rule that matches the latest transcript. You can change those waits in `transcriptionEndpointingPlan`.

| What Vapi sees | Setting | Default wait |
| --- | --- | ---: |
| The transcript ends in a number | `onNumberSeconds` | 0.5 s |
| Punctuation is detected | `onPunctuationSeconds` | 0.1 s |
| No punctuation is detected | `onNoPunctuationSeconds` | 1.5 s |

As new partial transcripts arrive, the heuristic reevaluates which timer applies to the latest text. If the caller pauses after “one two” and the transcript ends in a number, the number timer can expire before they continue. These rules use surface cues in the transcript. They have no way to tell whether a policy number is complete. [Vapi heuristic endpointing](https://docs.vapi.ai/customization/voice-pipeline-configuration#vapi-heuristic-endpointing)

Start another test call in the Dashboard. Say **“My policy number is A B one two … three four.”** Read it naturally, with a short pause after “two” as if you were checking the next digits. Listen for whether the assistant starts responding before “three four.” On another turn, answer a question with a quick **“Okay”** and notice how long it takes to respond. Keep those two timings in mind for the next calls.

#### Tune one timer and check the call logs

What changes if you give a punctuated reply half a second instead of a tenth? Apply the 500 ms wait below to find out. You’ll keep the Vapi provider and change just `onPunctuationSeconds`.

<AssistantApply config="/resources/assistants/learning-track-vapi-punctuation.json" label="Vapi endpointing with a 500 ms punctuation wait" :requires-starter="true" />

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

Make a fresh test call and say something short, like “I’m ready.” Then open the call under **Logs → Calls**. If you have detailed pipeline logs, look at the last relevant transcript update and when the model turn began. When the punctuation rule wins, look for roughly **500 ms** between them. The reply you hear comes later, once the model and voice have done their work. [Call logs](https://docs.vapi.ai/observability/logs/call-logs) · [Voice-to-voice latency](https://docs.vapi.ai/assistants/model-intelligence/understanding-latency)

To give callers more time between digits, increase `onNumberSeconds`. To respond sooner to speech that comes through without punctuation, lower `onNoPunctuationSeconds`. Try one change at a time. The next Apply button restores the default Vapi timers as it switches to LiveKit.

### 2. Try LiveKit and adjust the wait

Let’s see what changes when the detector can consider the conversation. End the call and apply LiveKit to the same assistant. Its `waitFunction` turns the detector’s estimate into a wait in milliseconds. Use English for this comparison, since that’s what Vapi’s LiveKit endpointing supports. [LiveKit’s wait function](https://docs.vapi.ai/customization/voice-pipeline-configuration#livekits-wait-function)

<AssistantApply config="/resources/assistants/learning-track-livekit.json" label="LiveKit smart endpointing" :requires-starter="true" />

Return to the assistant in the Dashboard and start a fresh test call. Repeat **“My policy number is A B one two … three four”** with the same pause, then try **“Okay”** again. Did it wait for the full number? Did the short reply still feel quick?

Now add `300 +` in front of the current `startSpeakingPlan.smartEndpointingPlan.waitFunction` expression to give the caller an extra 300 milliseconds. Save the change and repeat both phrases in a fresh call. Listen for whether the extra time helps with the number and how it changes the response to “Okay.”

### 3. Let Deepgram Flux detect the end of the turn

For the last call, let the transcriber make the decision. End the call and apply Deepgram Flux endpointing. This turns off the separate smart endpointing plan so Flux can listen for the end of the turn using both the audio and what was said. The `eotThreshold` controls how confident Flux needs to be, and `eotTimeoutMs` caps how long it can wait. [Deepgram Flux configuration](https://docs.vapi.ai/customization/voice-pipeline-configuration#deepgram-flux-configuration)

<AssistantApply config="/resources/assistants/learning-track-deepgram-flux.json" label="Deepgram Flux endpointing" :requires-starter="true" />

Go back to the Dashboard and start a new test call. Repeat the policy number and the quick **“Okay”** at the same pace. Compare where the assistant starts responding in each call. If all three handle the number, try a slightly longer pause in each configuration and see where the behavior starts to differ.

### 4. Use your own endpointing server

Suppose Avenford needs a longer pause whenever a policy number is still incomplete. You can give that decision to your own endpointing server. Vapi sends it the current transcript, and your server returns `timeoutSeconds` to tell Vapi how long to wait before treating the turn as complete. [Custom endpointing model configuration](https://docs.vapi.ai/customization/voice-pipeline-configuration#custom-endpointing-model-configuration)

### Interruption detection

So far you’ve been deciding when the assistant should start speaking. What if the caller needs to jump in once it’s talking? Set `stopSpeakingPlan.numWords` to wait for recognized words, or use `0` with `voiceSeconds` to interrupt based on voice activity. When an interruption qualifies, Vapi clears the speech pipeline and uses `backoffSeconds` to hold assistant audio briefly while the caller continues. The `user-interrupted` event can identify the interrupted LLM turn. Vapi’s public docs leave cancellation of the upstream model request unspecified. [Stop speaking process](https://docs.vapi.ai/customization/voice-pipeline-configuration#stop-speaking-process) · [User interrupted event](https://docs.vapi.ai/server-url/events#user-interrupted)

A caller can also resume **before the assistant starts speaking**. Deepgram Flux has an optional early-generation flow where `EagerEndOfTurn` lets an integration start preparing a reply and `TurnResumed` signals that it should discard the draft and keep listening. That behavior depends on how the integration handles the events. [Deepgram’s eager end-of-turn guide](https://developers.deepgram.com/docs/flux/voice-agent-eager-eot)

Think about how you’d react to “Hold on” versus a quick “uh-huh.” Put phrases that should interrupt in `interruptionPhrases`, and phrases the caller can say without stopping the assistant in `acknowledgementPhrases`. You can use words or multiword phrases in the language of the call. The setup below also waits for two recognized words for other speech and gives the caller a one-second backoff. [Interruption evaluation](https://docs.vapi.ai/customization/voice-pipeline-configuration#interruption-evaluation)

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

When the next model turn looks back, what version of the assistant’s reply should it see? By default, `modelOutputInMessagesEnabled` is `false`, so the cascaded pipeline uses a transcript of the assistant’s audio. Set it to `true` for the text the model generated. That keeps the exact wording and avoids speech recognition errors. The audio transcript is closer to what actually played if the caller cut in. [Create Assistant API](https://docs.vapi.ai/api-reference/assistants/create)

Picture the caller cutting in just after “I found your claim.” The model had also written “Your reference is CL-4821.” With the default, the next turn sees what the caller actually heard. With generated text in the history, the next turn can see the full reply, including the reference that never played.

## Compliance and input safety

Before Avenford starts recording, decide which calls you need to keep and how you’ll ask for consent. Vapi can ask for an explicit verbal response or play a notice that asks the caller to stay on the line. You can also screen transcripts with input filters. Your backend still verifies the caller’s identity and authorizes protected tool calls. [Recording consent](https://docs.vapi.ai/security-and-privacy/recording-consent-plan) · [Assistant input filters](https://docs.vapi.ai/api-reference/assistants/create) · [Tool trust boundaries](./03-tools.md#trust-boundaries-for-tool-inputs)

## Webhook server and live call control

Want Avenford’s server to hear how a call went? Use the assistant’s `server.url` and `serverMessages` to subscribe to a webhook such as `end-of-call-report`. A webhook can also ask for a decision during the call. When a transfer needs a destination, `transfer-destination-request` can ask your server which phone queue should take it. For events in a web app, use `clientMessages`. [Server events](https://docs.vapi.ai/server-url/events) · [Client events](https://docs.vapi.ai/api-reference/webhooks/client-message)

### Live listening and call control

Live call control goes the other way. For example, say the claims system returns a reference while Jordan is still on the line. Avenford’s backend could use the active call’s control URL to ask the assistant to say it. The listen URL is available separately for streaming live audio when configured. [Live call control](https://docs.vapi.ai/calls/call-features) · [Live listening](https://docs.vapi.ai/calls/call-listen)

## Assistant hooks

Sometimes you know exactly what should happen when an event occurs. Give the assistant a hook with an event, any conditions you need, and the actions to run. You can have it speak a message or run a tool without waiting for the model to make that decision.

Picture Jordan setting the phone down to look for paperwork. After 12 seconds of silence, Avenford could ask if they’re still there and do that up to twice. Use `customer.speech.timeout` to choose when to prompt, how often, and what to say. [Idle message configuration](https://docs.vapi.ai/assistants/idle-messages#configuration)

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

Publishing creates a numbered snapshot of the assistant configuration. With **Follow latest**, new calls use the current published version. With an explicit split, publishing another version leaves the split in place until it changes. Moving traffic back to the stable version rolls back routing. Restoring from version history creates a new version using the earlier configuration. [Version history](https://docs.vapi.ai/assistants/versioning/versioning-assistants#view-version-history) · [Traffic splitting](https://docs.vapi.ai/assistants/versioning/traffic-splitting)

Say you want to hear how a new greeting performs. You can send 10% of new calls to it and let the other 90% keep the greeting callers already hear.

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
