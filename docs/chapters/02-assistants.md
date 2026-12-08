# Chapter 2: Assistants

Imagine Jordan calling Avenford to report a car accident. What should the assistant say first? How should it listen, and what can it do to help? In this walkthrough, you’ll build the assistant that takes that call.

## How voice assistants hold a conversation

A conversation moves in **turns**. The caller says something, the assistant responds, and either can pause or interrupt. **Turn-taking** is how the assistant decides when to listen, when to respond, and when to yield.

In a **cascaded** assistant, a transcriber converts the caller’s audio to text, a large language model (LLM) generates a reply, and text-to-speech (TTS) turns it into audio. The walkthrough in this chapter uses this pipeline.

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

Let’s configure the three parts that handle Jordan’s call: the transcriber, the large language model, and the voice. Once those are in place, we can decide how the assistant opens the call.

### Start with what Jordan says

To help Jordan, the assistant first needs to know what he said. The `transcriber` converts Jordan’s audio into text for the rest of the pipeline. Choose a provider such as Deepgram, AssemblyAI, or Soniox and a speech recognition model that supports your callers’ languages. Depending on the model, you can set a language, enable multilingual recognition, or supply vocabulary hints.

On a test call, check the transcript for the details Avenford needs, such as street names and policy numbers. If a street name is already wrong in the transcript, start by checking the audio and transcriber settings. [Transcriber providers](https://docs.vapi.ai/providers/transcriber/overview) · [Deepgram](https://docs.vapi.ai/providers/transcriber/deepgram)

Here’s how to configure Deepgram Flux for English. Flux can detect the end of a turn itself. Set its confidence threshold and timeout under `transcriber`. Later in the chapter, you’ll hear how Flux’s turn detection compares with the other options.

```json
{
  "transcriber": {
    "provider": "deepgram",
    "model": "flux-general-en",
    "language": "en",
    "eotThreshold": 0.7,
    "eotTimeoutMs": 5000
  }
}
```

To keep transcription going if the primary provider fails, list the backups you want Vapi to try in `transcriber.fallbackPlan.transcribers`, in order. If you enable `fallbackPlan.autoFallback.enabled`, Vapi can choose an alternative after those backups are exhausted. Pick explicit backups when you need to control which providers handle the audio. Test the next turn after a switch. The backup receives audio from the point it connects, so the caller may need to repeat a detail. If the replacement lacks Flux’s native turn detection, the turn timing can change too. [Transcriber fallbacks](https://docs.vapi.ai/customization/transcriber-fallback-plan)

### Give the model a job

Once the transcriber has turned Jordan’s words into text, the **large language model (LLM)** uses that text, the conversation history, and the assistant’s instructions to decide what to say or do next. In the Vapi configuration, the top-level `model` object configures this LLM. The speech recognition and speech synthesis models have their own settings under `transcriber` and `voice`.

Choose an LLM that can follow your workflow and use the tools you’ll add later. Compare candidates on the same calls, then check response time and cost. Start with clear instructions before tuning model-specific settings such as `maxTokens` and `temperature`. [Model providers](https://docs.vapi.ai/providers/model/overview) · [Voice-to-voice latency](https://docs.vapi.ai/assistants/model-intelligence/understanding-latency)

Put the system prompt in a message with `role: "system"` under `model.messages`. Think of it as the instructions you’d give a new colleague before their first shift:

- **Set the role and scope.** Avenford’s assistant takes the initial report for motor or home incidents. It can say what happens next without promising coverage.
- **Write for a conversation.** Ask one short question at a time. If Jordan already said where it happened, move to the next missing detail. Read back anything he may need to correct.
- **Give it a path through the call.** Establish what happened, collect the details relevant to the type of claim, then summarize. Show how to recover if it mishears the caller or can’t help.
- **Make the boundaries concrete.** Use fictional details in this walkthrough. Don’t ask for payment details or government IDs. If the assistant can only summarize a report, tell it to leave the caller with a summary and explain what happens next.

Here’s how a short version of Avenford’s intake prompt fits into `model.messages`.

```json
{
  "model": {
    "provider": "openai",
    "model": "gpt-5.6-luna",
    "messages": [
      {
        "role": "system",
        "content": "You take initial motor and home incident reports for Avenford. Ask one short question at a time and use details the caller already shared. If something is unclear, ask them to repeat it. Summarize the report and invite corrections. Do not promise coverage or say a claim was filed."
      }
    ]
  }
}
```

When you connect your claims system in Chapter 3, you can reference saved tools by ID in `model.toolIds` or define transient tools inline in `model.tools`. Use the prompt to explain when to call them and what to do if they fail. As the workflow grows, give the prompt clear sections for role, spoken style, guardrails, caller context, workflow, and a few representative exchanges. [Voice AI prompting guide](https://docs.vapi.ai/prompting-guide) · [Chapter 3: Tools](./03-tools.md)

### Choose how the reply sounds

The LLM’s reply is text. The `voice` configuration tells Vapi how to turn that text into speech. You can choose one of Vapi’s own voices or use a provider such as Cartesia or ElevenLabs. Set the provider and `voiceId`, plus a synthesis model if your provider requires one. Before settling on a voice, listen to how it handles Avenford’s greeting, a policy number, and a summary of the incident. [Voice providers](https://docs.vapi.ai/providers/voice/overview)

For a voice that supports `speed`, start at its normal rate and listen to a sample reply. If the summary sounds rushed, try slowing it down. Some providers also offer model-specific controls for how the reply sounds, such as speaking style or stability. [Vapi Voice](https://docs.vapi.ai/providers/voice/vapi-voices) · [ElevenLabs voice settings](https://docs.vapi.ai/providers/voice/elevenlabs)

To tune how the voice pronounces a name, use `voice.chunkPlan.formatPlan.replacements` to change the text sent to the voice provider. With Vapi’s Elliot voice, for example, you can match the whole word “Avenford,” ignoring case, and send “Ay-ven-ford” for synthesis. [Voice formatting plan](https://docs.vapi.ai/assistants/voice-formatting-plan)

```json
{
  "voice": {
    "provider": "vapi",
    "voiceId": "Elliot",
    "version": 2,
    "speed": 1,
    "chunkPlan": {
      "enabled": true,
      "formatPlan": {
        "enabled": true,
        "replacements": [
          {
            "type": "regex",
            "regex": "\\bAvenford\\b",
            "value": "Ay-ven-ford",
            "options": [{ "type": "ignore-case", "enabled": true }]
          }
        ]
      }
    }
  }
}
```

If the primary voice fails, Vapi can try a backup from `voice.fallbackPlan.voices`. Choose a voice that speaks the same language and listen to how the switch sounds. Using another provider can help during an outage, though some failures can still end the call. [Voice fallbacks](https://docs.vapi.ai/voice-fallback-plan)

### First message and first-message mode

The first thing Jordan hears can be the same greeting and opening question Avenford uses for every caller. Put the wording in `firstMessage` and set `firstMessageMode` to `assistant-speaks-first` to play it at the start of the call.

```json
{
  "firstMessage": "Thanks for calling Avenford Insurance. What happened?",
  "firstMessageMode": "assistant-speaks-first"
}
```

If Jordan should speak first, choose `assistant-waits-for-user`. If the assistant should speak first and generate an opening that fits the context, choose `assistant-speaks-first-with-model-generated-message`. [Create Assistant API](https://docs.vapi.ai/api-reference/assistants/create)

Jordan might start explaining what happened before the greeting finishes. Set `firstMessageInterruptionsEnabled` to `true` if the assistant should let him cut in. Later interruptions are handled by `stopSpeakingPlan`, which you’ll try after the first call. [Create Assistant API](https://docs.vapi.ai/api-reference/assistants/create)

### Liquid variables

Suppose Avenford can look up a caller before the assistant speaks. The greeting could say “Hi Jordan,” and the prompt could already have a candidate policy number so the assistant knows which record to verify. **Liquid variables** are placeholders that Vapi fills with values for that call. You can use them in both `firstMessage` and the system message in `model.messages`.

Here are the two parts of the saved assistant configuration that use those values. Keep the rest of the model settings and the intake instructions from your assistant.

```json
{
  "firstMessage": "Hi {{ firstName }}, thanks for calling Avenford. What happened?",
  "model": {
    "messages": [
      {
        "role": "system",
        "content": "Help the caller report an incident. The account lookup found candidate policy {{ policyNumber }}. Follow the caller verification flow before discussing any policy details."
      }
    ]
  }
}
```

#### Look up the values on an inbound call

Back in [Chapter 1](./01-platform-core-concepts.md#what-happens-during-a-conversation), you saw how a phone number can ask your server which assistant should answer. Imagine Jordan dials Avenford’s claims line. The line uses dynamic routing, so Vapi sends an `assistant-request` webhook to Avenford’s server. The server recognizes that this is the claims line, chooses the saved FNOL assistant, and uses the caller’s number to look for a match in Avenford’s customer records.

The diagram follows that lookup from the incoming call to the two places where Vapi fills in the assistant’s configuration.

```mermaid
flowchart TD
  Caller[Jordan dials the claims line] --> Webhook[Vapi sends assistant-request to Avenford]
  Webhook --> Server[Avenford chooses the FNOL assistant]
  Server --> Lookup[Look up caller number in customer records]
  Lookup --> Reply[Return assistantId and variableValues]
  Reply --> Greeting[Fill firstName in the greeting]
  Reply --> Prompt[Fill policyNumber in the system prompt]
```

For a match with the fictional policy `AB1234`, the server could return the following response. The `assistantId` selects the saved assistant. The two values under `assistantOverrides.variableValues` fill the placeholders for this call.

```json
{
  "assistantId": "YOUR_AVENFORD_ASSISTANT_ID",
  "assistantOverrides": {
    "variableValues": {
      "firstName": "Jordan",
      "policyNumber": "AB1234"
    }
  }
}
```

If the lookup is ambiguous or has no match, use a generic greeting and ask for the information you need. A match on the caller’s number gives you a candidate record. Verify Jordan’s identity before using it to share protected details or take an action. [Dynamic variables](https://docs.vapi.ai/assistants/dynamic-variables#using-dynamic-variables-in-a-phone-call) · [Chapter 5: Phone numbers and telephony](./05-phone-numbers-and-telephony.md#choose-who-answers-when-the-call-arrives)

#### Pass the values when your app starts the call

Suppose Jordan starts a call from Avenford’s app instead. If the app already has those values, include the same `assistantId` and `assistantOverrides` in the Create Call request alongside your transport. For a WebSocket call, that’s the `transport` object from [Chapter 1’s Create Call example](./01-platform-core-concepts.md#saved-overridden-or-transient-configuration). Vapi fills the same two templates from the request. A fixed greeting works well for your first call. You can add personalized values when you’re ready to connect a customer lookup. [Assistant overrides](https://docs.vapi.ai/assistants/assistant-overrides) · [WebSocket transport](https://docs.vapi.ai/calls/websocket-transport)

### Speech quality and resilience

Jordan calls from his living room with the TV still on. A newsreader starts talking while he describes the accident. If both voices reach the transcriber clearly, a line from the TV could end up in the transcript. The assistant might then respond to something Jordan never said.

To keep the newsreader’s voice out of the conversation, Vapi can use Krisp smart denoising. Set `backgroundSpeechDenoisingPlan.smartDenoisingPlan.enabled` to `true` to enable it explicitly. It reduces background voices and noise in the incoming audio before transcription, so Jordan’s speech is easier to pick out. Vapi also offers experimental Fourier denoising. Try a call with background sound like your callers actually hear, then compare what you said with what appeared in the transcript. [Background speech denoising](https://docs.vapi.ai/documentation/assistants/conversation-behavior/background-speech-denoising)

### Artifact plan

Before your first call, decide what you’ll want to check afterward. Use `artifactPlan.recordingEnabled` if you need to hear what played, `artifactPlan.transcriptPlan.enabled` to read the conversation, and `artifactPlan.loggingEnabled` when you need to trace events such as tool calls. Later you can attach `artifactPlan.structuredOutputIds` to capture something specific, like whether Jordan reached intake. Choose what to keep based on what you need and what your callers have agreed to. [Call artifact options](https://docs.vapi.ai/assistants/call-recording#artifact-plan-options) · [Chapter 6](./06-structured-outputs-evaluation-and-observability.md)

### Set a few boundaries for the call

Once Jordan confirms the summary, the assistant can explain what happens next and say goodbye. If it should also hang up, add an [End Call tool](https://docs.vapi.ai/tools/hang-up). Set `maxDurationSeconds` if you need a hard limit on call length. When Avenford adds callbacks, check `voicemailDetection` and `voicemailMessage` so an answering machine gets the message you intend. For a flow that asks callers to enter digits, use `keypadInputPlan` to decide when the input is complete. Leave keypad input off when the assistant only needs spoken answers. [Assistant configuration](https://docs.vapi.ai/api-reference/assistants/create) · [Voicemail detection](https://docs.vapi.ai/calls/voicemail-detection)

### Create your first assistant

Let’s create the **Avenford FNOL assistant**. It handles the first notice of loss (FNOL) conversation for a fictional motor or home claim. It asks what happened and summarizes what it heard. This first version has no tools attached. You can practice the intake conversation before adding policy lookup or claim filing.

If this is your first Apply, follow [Getting started](../getting-started.md) to connect your organization first.

<AssistantApply config="/resources/assistants/learning-track-simple.json" label="Avenford FNOL assistant" />

Once the configuration is applied, open **Avenford FNOL Assistant** in **Assistants** in the same organization. Use the [US Dashboard](https://dashboard.vapi.ai) or [EU Dashboard](https://dashboard.eu.vapi.ai) to match the region you selected. Select **Talk** and allow microphone access. You can make this first call in your browser without setting up a phone number.

Play Jordan for a minute. Say you’re reporting a fictional car accident, answer a couple of questions, then correct one detail. Listen for whether the assistant asks one question at a time and uses what you already told it. When you hang up, open **Logs → Calls** and find the call. If audio and transcript are available, compare what you said with what the assistant heard. [Test an assistant](https://docs.vapi.ai/assistants/quickstart)

You’ve just put the whole conversation together. If the assistant jumped in during a pause, you heard the next setting we’ll tune.

## Transcription and turn-taking

**Voice activity detection** (VAD) detects when speech starts or pauses. **Endpointing** decides whether the caller has finished their turn. In the cascaded examples below, that decision sends the transcript to the LLM. Waiting longer at this step adds to the silence the caller hears. Transcription, model generation, speech synthesis, and network transport also contribute to the gap before the reply. [Voice-to-voice latency](https://docs.vapi.ai/assistants/model-intelligence/understanding-latency)

### Turn-taking with a fixed silence timer

Imagine Avenford’s assistant asks Jordan, “Ready to continue?” Jordan says “Okay,” and the assistant asks for his policy number. A simple timer treats half a second of silence as the end of each turn and sends the transcript to the LLM. That works for “Okay.” What happens when Jordan pauses to find the next few digits?

![Caller and assistant timeline. The fixed timer ends the policy number turn before the final two digits.](/diagrams/fixed-silence-endpointing.svg)

The pause after “one two” lasts longer than the timer. The LLM gets an incomplete number, and the assistant starts asking the caller to repeat it while they’re still saying “three four.”

### Turn-taking that uses context

Now replay that call with a detector that considers what the caller said. The words and pauses are the same. “Okay” sounds complete, so the assistant can move on quickly. “My policy number is A B one two…” sounds unfinished, so it gives the caller time to continue.

![Caller and assistant timeline. The detector waits through the pauses and the assistant reads back the complete policy number.](/diagrams/contextual-endpointing.svg)

After “three four,” the assistant waits a little in case there are more digits. Then it can read back the whole number in one go.

### Configure turn-taking in Vapi

You’ve seen how the same pause can mean two different things. In Vapi, you can tune how your assistant handles it with `startSpeakingPlan`. You have four ways to choose what decides when the caller’s turn ends.

- **Vapi** (`smartEndpointingPlan.provider: "vapi"`) uses rules based on the transcript, even if your transcriber can detect turns itself. Leave out `transcriptionEndpointingPlan` to use the default timers.
- **LiveKit** (`smartEndpointingPlan.provider: "livekit"`) uses the English conversation transcript to estimate whether the caller has finished their turn.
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

#### Try deliberately long waits

Now exaggerate the waits so you can hear exactly what the timers do. Keep Vapi endpointing and wait **2 seconds** after a number, **3 seconds** after punctuation, and **3 seconds** without punctuation. Three seconds is the API maximum for these timers. These settings are for the exercise. On a real call, a pause that long after “Okay” can make the assistant sound like it stopped listening.

<AssistantApply config="/resources/assistants/learning-track-vapi-punctuation.json" label="Vapi endpointing with deliberately long waits" :requires-starter="true" />

```json
{
  "startSpeakingPlan": {
    "smartEndpointingPlan": { "provider": "vapi" },
    "transcriptionEndpointingPlan": {
      "onNumberSeconds": 2,
      "onPunctuationSeconds": 3,
      "onNoPunctuationSeconds": 3
    }
  }
}
```

Make a fresh test call. Repeat the policy number with the same pause after “two,” then give a quick **“Okay”** on another turn. Did the extra wait give you time to finish the number? How long did it take to get a reply to “Okay”? Compare both with your first call and notice when the silence starts to feel unnatural.

#### Follow one turn in the call logs

Open **Logs → Calls** in the Dashboard, select your latest test call, then open its **Logs** tab. If detailed pipeline logs are available, find one turn where you finished a short sentence. Look for these three entries from the same turn. Here’s what they looked like in a test with a punctuated transcript. [Call logs](https://docs.vapi.ai/observability/logs/call-logs)

| Time | Category | Message |
| --- | --- | --- |
| 11:23:41.529 | Transcriber | `Deepgram flux final transcript` |
| 11:23:41.529 | Transcriber | `EndOfTurn` |
| 11:23:44.532 | Pipeline | `Endpointing triggered` |

Deepgram Flux finalized the transcript and reported `EndOfTurn` at the same time. Vapi received that signal, but this exercise sets `smartEndpointingPlan.provider` to `"vapi"`, so the transcript rules decide when to end the turn. **Endpointing triggered** comes **3.003 seconds** after the final transcript, about the three seconds configured for punctuation. [Endpointing decision order](https://docs.vapi.ai/customization/voice-pipeline-configuration#start-speaking-process)

Find the same entries for the policy number. When the number rule matches, expect roughly **2 seconds**. When the punctuation or no-punctuation rule matches, expect roughly **3 seconds**. A few milliseconds of difference are normal. Measure to **Endpointing triggered** to see the timer’s effect. The reply you hear also includes the time to generate and synthesize it. [Voice-to-voice latency](https://docs.vapi.ai/assistants/model-intelligence/understanding-latency)

With heuristics, you tune each timer to balance two things: giving callers time to finish and responding quickly when they’re done. LiveKit uses the transcript’s context to estimate whether a short reply is complete or a longer thought is still in progress. That gives it a way to make different decisions for “Okay” and a half-read policy number. The next Apply button restores the default Vapi timers as it switches to LiveKit.

### 2. Try LiveKit and adjust the wait

Now apply LiveKit to the same assistant. LiveKit uses the context in the transcript to estimate whether the caller has finished their turn. Its `waitFunction` turns that estimate into a wait in milliseconds. Use English for this comparison, since that’s what Vapi’s LiveKit endpointing supports. [LiveKit’s wait function](https://docs.vapi.ai/customization/voice-pipeline-configuration#livekits-wait-function)

<AssistantApply config="/resources/assistants/learning-track-livekit.json" label="LiveKit smart endpointing" :requires-starter="true" />

Return to the assistant in the Dashboard and start a fresh test call. Repeat **“My policy number is A B one two … three four”** with the same pause, then try **“Okay”** again. Did it wait for the full number? Did the short reply still feel quick?

Open the call’s **Logs** tab and find **Endpointing triggered** for one of those turns. Expand the entry and check that the provider is `livekit`. Compare the time from the final transcript to that entry with the time you saw in the Vapi heuristics exercise. Try both the short reply and the policy number.

This configuration sets `startSpeakingPlan.smartEndpointingPlan.waitFunction` to the following expression. It returns a wait in milliseconds from LiveKit’s estimate `x`. [LiveKit’s wait function](https://docs.vapi.ai/customization/voice-pipeline-configuration#livekits-wait-function)

```text
2000 / (1 + exp(-10 * (x - 0.5)))
```

If you want to hear what an extra pause sounds like, try this version. Adding `300 +` gives every turn another 300 milliseconds of endpointing wait, whatever value LiveKit supplies for `x`. Save the change and repeat both phrases in a fresh call. Listen for whether the extra time helps with the number and how it feels after “Okay.”

```text
300 + 2000 / (1 + exp(-10 * (x - 0.5)))
```

### 3. Let Deepgram Flux detect the end of the turn

For the last call, let the transcriber make the decision. Apply Deepgram Flux endpointing to turn off the separate smart endpointing plan. Flux listens for the end of the turn using both the audio and what was said. The `eotThreshold` controls how confident Flux needs to be, and `eotTimeoutMs` caps how long it can wait. [Deepgram Flux configuration](https://docs.vapi.ai/customization/voice-pipeline-configuration#deepgram-flux-configuration)

<AssistantApply config="/resources/assistants/learning-track-deepgram-flux.json" label="Deepgram Flux endpointing" :requires-starter="true" />

Go back to the Dashboard and start a new test call. Repeat the policy number and the quick **“Okay”** at the same pace. Compare where the assistant starts responding in each call. If all three handle the number, try a slightly longer pause in each configuration and see where the behavior starts to differ.

Open this call’s **Logs** tab and find `EndOfTurn` and **Deepgram flux final transcript** for the same turn. Look for the model request starting at nearly the same time or shortly afterward. When Flux decides the turn has ended, there’s no separate **Endpointing triggered** entry for that decision. Vapi can send the final transcript to the LLM as soon as it arrives, without waiting for the heuristic timer or LiveKit. [Endpointing decision order](https://docs.vapi.ai/customization/voice-pipeline-configuration#start-speaking-process)

Expand `EndOfTurn` and look in `attributes.message` for `end_of_turn_confidence`. Compare it with the configured `transcriber.eotThreshold` of `0.7` on a turn that Flux ended based on confidence. If the event shows a timeout trigger, Flux can end the turn even when the score is below the threshold. [Flux event fields](https://developers.deepgram.com/reference/speech-to-text/listen-flux) · [Flux end-of-turn parameters](https://developers.deepgram.com/docs/flux/configuration)

### 4. Use your own endpointing server

Suppose Avenford needs a longer pause whenever a policy number is still incomplete. You can give that decision to your own endpointing server. Vapi sends it the current transcript, and your server returns `timeoutSeconds` to tell Vapi how long to wait before treating the turn as complete. [Custom endpointing model configuration](https://docs.vapi.ai/customization/voice-pipeline-configuration#custom-endpointing-model-configuration)

::: tip Start with your transcriber’s built-in endpointing
For most use cases, start with a transcriber that can use context to decide when the caller has finished. Deepgram Flux, Soniox, and supported AssemblyAI models are good places to look. Leave `startSpeakingPlan.smartEndpointingPlan` unset so Vapi can use the transcriber’s end-of-turn signal.

Check which models support your callers’ languages and what you can tune. Then try a quick “Okay” and a paused policy number, just as you did with Jordan’s call. [Transcriber providers](https://docs.vapi.ai/providers/transcriber/overview) · [Native endpointing in Vapi](https://docs.vapi.ai/customization/voice-pipeline-configuration#start-speaking-process)
:::

### Interruption detection

Suppose the assistant reads back the wrong street name and Jordan cuts in to correct it. Use `stopSpeakingPlan` to configure when the assistant stops speaking and gives him the floor.

Jordan starts his correction with “It was Maple…” Set `numWords` to `3` so Vapi stops the assistant once it recognizes those first three words. For interruptions based on how long the caller has been speaking, set `numWords` to `0` and tune `voiceSeconds`. [Number of words](https://docs.vapi.ai/customization/voice-pipeline-configuration#number-of-words)

Jordan pauses for a moment before finishing with “Maple Avenue.” With `backoffSeconds: 1`, Vapi holds assistant audio for one second after the interruption. Even if endpointing treats that short pause as the end of his turn, the assistant can’t speak again until the backoff ends. That gives Jordan room to finish the correction without the two cutting each other off again. [Backoff seconds](https://docs.vapi.ai/customization/voice-pipeline-configuration#backoff-seconds)

Now suppose the assistant reads the street name back correctly and Jordan says “That’s exactly right” while it’s still talking. That’s three words, but he’s just following along. Add it and “uh-huh” to `acknowledgementPhrases` so the assistant keeps speaking. For times when Jordan needs the floor right away, add “Stop” and “Hold on” to `interruptionPhrases`. They interrupt as soon as Vapi recognizes them, even below the usual word threshold. The plan below puts those rules together. [Interruption evaluation](https://docs.vapi.ai/customization/voice-pipeline-configuration#interruption-evaluation)

```json
{
  "stopSpeakingPlan": {
    "numWords": 3,
    "backoffSeconds": 1,
    "interruptionPhrases": ["stop", "hold on"],
    "acknowledgementPhrases": ["uh-huh", "that's exactly right"]
  }
}
```

| What Jordan says during the readback | What the assistant does |
| --- | --- |
| “Okay.” | Keeps speaking. One word is below the threshold. |
| “That’s exactly right.” | Keeps speaking. The acknowledgement matches even though it has three words. |
| “Stop.” | Yields as soon as Vapi recognizes the interruption phrase. One word is enough here. |
| “The street name is different.” | Yields once Vapi recognizes three words. |

You can add your own words and phrases to either list. Try the ones your callers actually use, and save the interruption list for phrases that clearly ask the assistant to give up the floor.

Now let the assistant finish the readback and wait for Jordan’s answer. If he says “That’s exactly right” then, Vapi treats it as normal caller input, even though it’s in `acknowledgementPhrases`. The phrase lists and word threshold only decide what can interrupt the assistant while it’s speaking. [Speech configuration](https://docs.vapi.ai/customization/speech-configuration#stop-speaking-plan)

### Assistant speech in conversation history

Now imagine the assistant starts a reply with “I found your claim.” Jordan cuts in as soon as he hears that sentence. The model had already written the next line, “Your reference is CL-4821,” but the assistant hadn’t played it yet. Should the next model turn see the whole reply or just the part Jordan heard?

By default, `modelOutputInMessagesEnabled` is `false`, so the cascaded pipeline uses a transcript of the assistant’s audio. That better reflects what Jordan heard. Set it to `true` to keep the exact generated wording and avoid speech recognition errors in the history. In that case, the next turn can see the full reply, including the reference that never played. [Create Assistant API](https://docs.vapi.ai/api-reference/assistants/create)

## Compliance and input safety

Suppose Avenford needs a record that Jordan reached Claims Intake, but has no reason to keep the audio. Start by deciding what should be generated in `artifactPlan`, what consent you need, and where any retained data can go.

| If you need to… | Start here |
| --- | --- |
| Turn off audio recording or omit the transcript | Set `artifactPlan.recordingEnabled` or `artifactPlan.transcriptPlan.enabled` to `false`. Review `loggingEnabled` separately. |
| Ask before recording | Configure `compliancePlan.recordingConsentPlan`. You can ask for an explicit verbal response or play a notice that asks the caller to stay on the line. |
| Limit what Vapi retains | Check whether Zero Data Retention (ZDR) is available for your organization. With ZDR, Vapi retains the call record and limited operational metrics. Vapi skips storing recordings, transcripts, messages, summaries, and detailed pipeline logs. |
| Handle regulated data | Review HIPAA or PCI requirements and eligible providers for the use case. HIPAA mode and ZDR are mutually exclusive. |
| Screen caller transcripts | Use `compliancePlan.securityFilterPlan` to configure filtering before transcript text reaches the model. Keep identity verification and tool authorization in your backend. |

Here’s a fragment for turning off those call artifacts. Use it when you’ve decided the workflow can run without them. You’ll have less evidence for debugging, and you still need to decide what your own backend or storage retains.

```json
{
  "artifactPlan": {
    "recordingEnabled": false,
    "transcriptPlan": { "enabled": false },
    "loggingEnabled": false
  }
}
```

[Recording consent](https://docs.vapi.ai/security-and-privacy/recording-consent-plan) · [Log retention and compliance](https://docs.vapi.ai/observability/logs/overview) · [HIPAA](https://docs.vapi.ai/security-and-privacy/hipaa) · [PCI](https://docs.vapi.ai/security-and-privacy/pci) · [Assistant configuration](https://docs.vapi.ai/api-reference/assistants/update)

## Webhook server and live call control

When Jordan hangs up, Avenford’s backend can save the outcome or start follow-up work. Give Vapi an HTTPS endpoint through `server.url` and subscribe with `serverMessages`. Use a saved credential with `server.credentialId` and verify requests at the endpoint. If you set `serverMessages`, list every event you still need because your list replaces the defaults. [Server events](https://docs.vapi.ai/server-url/events) · [Server authentication](https://docs.vapi.ai/server-url/server-authentication)

Start with `end-of-call-report` for after-call processing. Here’s the part of a report a claims app could use to match the call to its own record. Transcript and other artifact fields depend on the call and its configuration.

```json
{
  "message": {
    "type": "end-of-call-report",
    "call": { "id": "YOUR_CALL_ID" },
    "endedReason": "customer-ended-call",
    "artifact": {
      "transcript": "User: I’m calling about a motor claim."
    }
  }
}
```

Use the call ID to save or update the same record if delivery repeats. Acknowledge the report promptly after accepting it, then do slower work outside the webhook request. Some events need an answer while the caller waits. For example, `assistant-request` needs a routing response, and a synchronous `tool-calls` message needs results. Decide which kind you’re receiving by checking `message.type`. [End-of-call report](https://docs.vapi.ai/server-url/end-of-call-report) · [Chapter 3: Tools](./03-tools.md)

### Live listening and call control

Now imagine Jordan asks whether the claims system has received the incident photos. An asynchronous Function tool can start the lookup while the assistant keeps talking. When Avenford’s backend finishes, it can send the answer to the active call’s `monitor.controlUrl`. The control URL can come from the tool event or from Get Call. Scope it to the correct call, check that the call is still in progress, and keep the URL private. If live control requires authentication, use the public key for the control command as documented. For listening to the audio stream, use the separate listen URL. [Live call control](https://docs.vapi.ai/calls/call-features) · [Live listening](https://docs.vapi.ai/calls/call-listen)

Here’s an `add-message` command the backend could post after it confirms the upload. This lets the assistant use the result on its next turn without interrupting Jordan.

```json
{
  "type": "add-message",
  "message": {
    "role": "system",
    "content": "The claims service confirmed that the incident photos were received."
  },
  "triggerResponseEnabled": false
}
```

Use `triggerResponseEnabled: true` when you want the assistant to respond right away. If you already know the exact words to play, use a `say` command. An asynchronous handler’s HTTP response still doesn’t become the original tool result. The control command is a separate step, so correlate the job and the callback to the same call. If Jordan has already hung up, finish the job in your backend and use your usual follow-up flow. [Add a message during a call](https://docs.vapi.ai/calls/call-features#add-a-message-to-the-conversation)

## Assistant hooks

If Jordan sets the phone down to look for paperwork, the assistant can give him time to search before asking if he’s still there. A **hook** lets you define the event, any conditions, and what Vapi should do when it occurs. For this call, use `customer.speech.timeout` to speak a prompt after 12 seconds of silence, up to twice. A hook can also run a tool without waiting for the model to make that decision. [Idle message configuration](https://docs.vapi.ai/assistants/idle-messages#configuration)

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

Suppose a pipeline error occurs while Jordan is still on the phone. Avenford can give those calls a route to the contact center. A `call.ending` hook checks the reason and attempts a transfer for matching failures. Here’s the shape with a placeholder destination.

```json
{
  "hooks": [
    {
      "on": "call.ending",
      "filters": [
        {
          "type": "oneOf",
          "key": "call.endedReason",
          "oneOf": ["pipeline-error"]
        }
      ],
      "do": [
        {
          "type": "tool",
          "tool": {
            "type": "transferCall",
            "destinations": [
              { "type": "number", "number": "+12025550123" }
            ]
          }
        }
      ]
    }
  ]
}
```

Use a destination you control and test it on the phone connection you’ll actually use. The hook can attempt recovery while the line is still available. Some failures happen before a call connects or after it can no longer be transferred. A matching hook also doesn’t establish that anyone answered the transfer. Check the call and provider logs so you know what Jordan experienced. [Pipeline error hook](https://docs.vapi.ai/assistants/assistant-hooks#example-transfer-on-pipeline-error) · [Transfer outcomes](https://docs.vapi.ai/tools/transfer-call)

## Versions and traffic splitting

Say Avenford rewrites the opening question. First save and test the draft. Publishing gives you a numbered version you can call again. With **Follow latest**, new calls get the latest published version. Publish at **0%** when you want to test a candidate by version before sending it live traffic. Once a split is active, it keeps sending calls to the selected versions until you change the split. [Version history](https://docs.vapi.ai/assistants/versioning/versioning-assistants#view-version-history) · [Traffic splitting](https://docs.vapi.ai/assistants/versioning/traffic-splitting)

For a small rollout, give the new greeting 10% of new calls and keep the other 90% on the version you trust.

```mermaid
flowchart TD
  Call[New call] --> Assistant[Saved assistant ID]
  Assistant --> Mode{Which routing mode is configured?}
  Mode -->|Follow latest| Latest[100% to the current published version]
  Mode -->|Explicit split| Split[Use the configured weights]
  Split -->|90% of new calls| Stable[v3: stable greeting]
  Split -->|10% of new calls| Candidate[v4: candidate greeting]
```

If you manage the rollout from your backend, send the full allocation to `POST /traffic-allocations`. Replace the ID and version labels with your own published versions. The shares must total 100%.

```json
{
  "assistantId": "YOUR_ASSISTANT_ID",
  "targets": [
    { "assistantVersion": "v3", "percentage": 90 },
    { "assistantVersion": "v4", "percentage": 10 }
  ]
}
```

Compare calls by version. For the new greeting, listen for a clearer opening and check whether more callers get to intake. If it performs worse, move new traffic back to the stable version. Calls already in progress keep their version. If you want to work from an older configuration again, restore it as a new version. [Traffic splitting API](https://docs.vapi.ai/assistants/versioning/traffic-splitting#splitting-via-the-api)

## Check your understanding

<ChapterQuiz :chapter="2" />

## Further documentation

- [Assistant quickstart](https://docs.vapi.ai/assistants/quickstart)
- [Model providers](https://docs.vapi.ai/providers/model/overview)
- [Transcriber providers](https://docs.vapi.ai/providers/transcriber/overview)
- [Voice providers](https://docs.vapi.ai/providers/voice/overview)
- [Chapter 3: Tools](./03-tools.md)
- [Dynamic variables](https://docs.vapi.ai/assistants/dynamic-variables)
