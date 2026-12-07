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

Let’s build the assistant in the order Jordan will experience it. First it needs to hear the caller. Then it needs to decide what to say and speak the reply.

### Start with what Jordan says

The `transcriber` turns audio into text. Start with a provider and model that support your callers’ languages, then listen for the things that matter in your workflow. For Avenford, that’s street names, policy numbers, and short replies like “yes.” Deepgram, AssemblyAI, and Soniox are a few options. Depending on the model, you can configure a language, use multilingual recognition, or supply vocabulary hints. Check the actual transcript before trying to fix a misunderstood word in the prompt. [Transcriber providers](https://docs.vapi.ai/providers/transcriber/overview) · [Deepgram](https://docs.vapi.ai/providers/transcriber/deepgram)

Here’s the transcriber from the starter. Flux can detect the end of a turn itself, and we’ll let it do that later so you can hear the difference. Its confidence and timeout settings live here under `transcriber`.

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

If transcription stops during a call, Vapi can try the backup configurations you place in `transcriber.fallbackPlan.transcribers`, in the order you list them. If you also enable `fallbackPlan.autoFallback.enabled`, Vapi can choose an alternative after those backups are exhausted. Pick explicit backups if you need to control which providers handle the audio. Give them the language your caller needs, and test the next turn after a switch. Audio sent to the failed connection isn’t replayed, and Flux’s native turn detection won’t carry over to another transcriber. [Transcriber fallbacks](https://docs.vapi.ai/customization/transcriber-fallback-plan)

### Give the model a job

Once Jordan’s words are available, the `model` uses them to decide what to say or do. Choose a provider and model that can follow your workflow and handle the tools you plan to add. Compare them on the same calls. Can the model accept a correction, avoid asking twice, and recover when it’s missing a detail? Then listen for how long it takes to answer and check the cost. Settings such as `maxTokens` and `temperature` are model dependent. Start with a clear prompt before adjusting them. [Model providers](https://docs.vapi.ai/providers/model/overview) · [Voice-to-voice latency](https://docs.vapi.ai/assistants/model-intelligence/understanding-latency)

Put the system prompt in a message with `role: "system"` under `model.messages`. Think of it as the instructions you’d give a new colleague before their first shift:

- **Set the role and scope.** Avenford’s assistant takes the initial report for motor or home incidents. It can say what happens next without promising coverage.
- **Write for a conversation.** Ask one short question at a time. If Jordan already said where it happened, move to the next missing detail. Read back anything they may need to correct.
- **Give it a path through the call.** Establish what happened, collect the details relevant to the type of claim, then summarize. Show how to recover if it mishears the caller or can’t help.
- **Make the boundaries concrete.** Use fictional details in this walkthrough. Don’t ask for payment details or government IDs. The starter can summarize a report, but it has no tool to file one.

Here’s a shortened version of what those instructions could look like in the configuration. The Apply button below uses the fuller starter prompt.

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

When you connect your claims system in Chapter 3, you can attach saved tools with `model.toolIds` or define them in `model.tools`. Use the prompt to explain when to call them and what to do if they fail. As the workflow grows, give the prompt clear sections for role, spoken style, guardrails, caller context, workflow, and a few representative exchanges. [Voice AI prompting guide](https://docs.vapi.ai/prompting-guide) · [Chapter 3: Tools](./03-tools.md)

### Choose how the reply sounds

The `voice` turns the reply into speech. Start with a provider and `voiceId`. Some providers also ask for a synthesis model. Vapi Voice, Cartesia, and ElevenLabs are examples. Listen to the same greeting, a policy number, and an explanation of what happens next. A voice that sounds good in a short preview may read names or digits differently in a real call. [Voice providers](https://docs.vapi.ai/providers/voice/overview)

The starter uses Vapi Voice’s Elliot at its normal speed. If Jordan finds the summary rushed, try a slightly slower rate on a voice that supports `speed`. Prosody is the rhythm, emphasis, and intonation of speech. Some providers expose controls for it through style, stability, or other model-specific settings. Avenford’s starter also uses `voice.chunkPlan.formatPlan.replacements` to help the voice pronounce the company name. [Vapi Voice](https://docs.vapi.ai/providers/voice/vapi-voices) · [ElevenLabs voice settings](https://docs.vapi.ai/providers/voice/elevenlabs)

Here’s the core voice configuration from the starter. Its pronunciation rules sit alongside these fields under `voice`.

```json
{
  "voice": {
    "provider": "vapi",
    "voiceId": "Elliot",
    "version": 2,
    "speed": 1
  }
}
```

Pick a backup under `voice.fallbackPlan.voices` if you want Vapi to try another voice when the primary fails. Use a voice that fits the same language and test how the switch sounds. A backup from another provider can help when the primary provider has an outage. Some failures can still end the call. [Voice fallbacks](https://docs.vapi.ai/voice-fallback-plan)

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

Picture Jordan calling from a busy road. The transcriber needs to hear their account over the traffic. The starter enables smart denoising with `backgroundSpeechDenoisingPlan.smartDenoisingPlan.enabled`. Vapi uses Krisp for smart denoising and also offers an optional Fourier plan for more tuning. Start by comparing the audio and transcript with noise similar to what your callers actually hear. Denoising helps with noisy input. A provider fallback helps when a voice or transcriber fails. [Background speech denoising](https://docs.vapi.ai/documentation/assistants/conversation-behavior/background-speech-denoising)

### Artifact plan

Before your first call, decide what you’ll want to check afterward. Use `artifactPlan.recordingEnabled` if you need to hear what played, `artifactPlan.transcriptPlan.enabled` to read the conversation, and `artifactPlan.loggingEnabled` when you need to trace events such as tool calls. Later you can attach `artifactPlan.structuredOutputIds` to capture something specific, like whether Jordan reached intake. Choose what to keep based on what you need and what your callers have agreed to. [Call artifact options](https://docs.vapi.ai/assistants/call-recording#artifact-plan-options) · [Chapter 6](./06-structured-outputs-evaluation-and-observability.md)

### Set a few boundaries for the call

For the first browser call, you can leave most call settings alone. Revisit them when you know what should happen outside the happy path. Use `maxDurationSeconds` for a hard limit on call length. Plan a closing line for the normal end of intake, and add an [End Call tool](https://docs.vapi.ai/tools/hang-up) when the assistant needs to hang up itself. For outbound callbacks, check `voicemailDetection` and `voicemailMessage` so an answering machine gets the message you intend. If your flow asks callers to enter digits, look at `keypadInputPlan` and decide when the input is complete. Avenford’s starter keeps keypad input disabled. [Assistant configuration](https://docs.vapi.ai/api-reference/assistants/create) · [Voicemail detection](https://docs.vapi.ai/calls/voicemail-detection)

### Create your first assistant

Let’s create the **Avenford FNOL assistant**. It handles the first notice of loss (FNOL) conversation for a fictional motor or home claim. It asks what happened and summarizes what it heard. This starter has no tools attached, so it can practice intake without filing a claim or looking up a policy.

If this is your first Apply, follow [Getting started](../getting-started.md) to connect your demo organization first.

<AssistantApply config="/resources/assistants/learning-track-simple.json" label="Avenford FNOL assistant" />

Once the configuration is applied, open **Avenford FNOL Assistant** in **Assistants** in the same organization. Use the [US Dashboard](https://dashboard.vapi.ai) or [EU Dashboard](https://dashboard.eu.vapi.ai) to match the region you selected. Select **Talk** and allow microphone access. You can make this first call in your browser without setting up a phone number.

Play Jordan for a minute. Say you’re reporting a fictional car accident, answer a couple of questions, then correct one detail. Listen for whether the assistant asks one question at a time and uses what you already told it. When you hang up, open **Logs → Calls** and find the call. If audio and transcript are available, compare what you said with what the assistant heard. [Test an assistant](https://docs.vapi.ai/assistants/quickstart)

You’ve just put the whole conversation together. If the assistant jumped in during a pause, you heard the next setting we’ll tune.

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

Suppose Avenford needs a record that Jordan reached Claims Intake, but has no reason to keep the audio. Start by deciding what should be generated in `artifactPlan`, what consent you need, and where any retained data can go.

| If you need to… | Start here |
| --- | --- |
| Turn off audio recording or omit the transcript | Set `artifactPlan.recordingEnabled` or `artifactPlan.transcriptPlan.enabled` to `false`. Review `loggingEnabled` separately. |
| Ask before recording | Configure `compliancePlan.recordingConsentPlan`. You can ask for an explicit verbal response or play a notice that asks the caller to stay on the line. |
| Limit what Vapi retains | Check whether Zero Data Retention (ZDR) is available for your organization. Vapi documents that ZDR excludes call recordings, transcripts, messages, summaries, and detailed pipeline logs from its stored data. The call record and limited operational metrics remain available. |
| Handle regulated data | Review HIPAA or PCI requirements and eligible providers for the use case. Vapi documents that HIPAA mode and ZDR cannot be enabled together. |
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
