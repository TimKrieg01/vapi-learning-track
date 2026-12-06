type Question = {
  prompt: string
  choices: [string, string, string]
  answer: 0 | 1 | 2
  explanation: string
}

export const chapterQuestions = {
  1: [
    {
      prompt: "Avenford’s saved assistant has a standard greeting. For Jordan’s call, it should greet Jordan by name using a different first message. The next caller should still get the standard greeting. Which setup reuses the saved configuration?",
      choices: [
        "Send a complete inline assistant for Jordan’s call.",
        "Use the saved assistant and send a first-message override for Jordan’s call.",
        "Edit and publish the saved assistant’s first message.",
      ],
      answer: 1,
      explanation: "Use the saved assistant with a per-call override. A transient assistant would need its own inline configuration. Publishing an edit changes the saved configuration for future calls that use that version.",
    },
  ],
  2: [
    {
      prompt: "Avenford uses Deepgram Flux (flux-general-en). Smart Endpointing is Off, so startSpeakingPlan.smartEndpointingPlan is omitted. Who decides when the caller finishes speaking in this setup?",
      choices: [
        "Deepgram Flux’s native end-of-turn detector",
        "Vapi’s transcript timing rules",
        "LiveKit’s turn detector",
      ],
      answer: 0,
      explanation: "Deepgram Flux supplies native end-of-turn events. With the plan omitted, Vapi uses those events if available and falls back to transcript timing if they are unavailable.",
    },
    {
      prompt: "The model generates “I found your claim. Your reference is CL-4821.” The caller hears the first sentence and interrupts. In this cascaded call, modelOutputInMessagesEnabled is true. What can the model see in the next turn’s history?",
      choices: [
        "Only “I found your claim.”",
        "Neither sentence, because the caller interrupted.",
        "Both sentences, including the reference the caller didn’t hear.",
      ],
      answer: 2,
      explanation: "With the setting enabled, the generated text goes into model history. The caller heard only the audio that played before the interruption.",
    },
    {
      prompt: "Avenford’s inbound routing server looks up Jordan before the assistant starts. The saved first message uses {{ firstName }}. Where should the server put Jordan’s name in its assistant-request response?",
      choices: [
        "In assistantOverrides.variableValues.firstName",
        "In the assistant’s serverMessages list",
        "In a tool result sent after the first turn",
      ],
      answer: 0,
      explanation: "Return firstName under assistantOverrides.variableValues along with the assistant selection. Vapi can then render the greeting before the first turn.",
    },
  ],
  3: [
    {
      prompt: "A claim lookup needs a reference supplied by the caller and the active call ID supplied by Vapi. Which fields build the JSON body of an API Request tool?",
      choices: [
        "headers.properties and variableExtractionPlan.aliases",
        "The model-facing body schema and the top-level parameters for static body fields",
        "function.parameters and serverMessages",
      ],
      answer: 1,
      explanation: "The model supplies values described by the Request Body schema. Vapi adds the top-level parameters configured as Static Body Fields.",
    },
    {
      prompt: "A policy lookup returns a policy object with a coverageTier field. You want to save policy.coverageTier in the call variable memberTier. What should you configure?",
      choices: [
        "A required Request Body property named memberTier",
        "A static parameter that reads memberTier",
        "A response alias named memberTier with the Liquid value {{ $.policy.coverageTier }}",
      ],
      answer: 2,
      explanation: "The alias uses the Liquid path to read the nested field and saves it under the new key memberTier.",
    },
    {
      prompt: "A claim-intake tool has one rejection condition. It returns true whenever callerVerification differs from 'verified'. The verification tool ran, but callerVerification is 'unverified'. The model now calls the intake tool. What happens?",
      choices: [
        "Vapi rejects the attempt before executing the intake tool.",
        "Vapi runs the tool because the verification tool ran at least once.",
        "Vapi runs the tool because the variable exists.",
      ],
      answer: 0,
      explanation: "The condition evaluates to true, so Vapi rejects the attempt. The verification tool must have saved the value 'verified' for this gate to allow execution.",
    },
    {
      prompt: "A Function tool receives a non-empty bot_say. Its request-start entry is omitted. What can the caller hear, and when can the tool begin?",
      choices: [
        "The request starts immediately while bot_say plays.",
        "Vapi waits for bot_say to finish and may also play its default start filler.",
        "The caller always hears only bot_say because it replaces any start message.",
      ],
      answer: 1,
      explanation: "A non-empty bot_say plays before execution. Add a request-start entry with empty content to suppress the possible second acknowledgment.",
    },
  ],
  4: [
    {
      prompt: "A caller might hang up with Identification, Claims Intake, or the Policy Advisor active. Avenford wants the same call outcome output available whichever assistant ends the call. Where should it attach the definition?",
      choices: [
        "Only on the first member, because it starts the call.",
        "On the handoff tool that connects the members.",
        "On every possible ending assistant’s effective artifact plan, for example through a shared squad override.",
      ],
      answer: 2,
      explanation: "Configure every possible ending assistant’s effective artifact plan. An output attached only to the entry assistant can be missing after a handoff.",
    },
    {
      prompt: "Avenford starts a call on a standalone assistant. It needs to hand off to a saved Policy Advisor assistant. Does the call have to start with a squad?",
      choices: [
        "No. The standalone assistant can use a handoff tool targeting the saved Policy Advisor by assistant ID.",
        "Yes. The target must always belong to the same squad as the source.",
        "No. Put the Policy Advisor’s name in the system prompt and omit the handoff tool.",
      ],
      answer: 0,
      explanation: "A standalone assistant can hand off to another saved assistant by ID through a configured handoff tool.",
    },
  ],
  5: [
    {
      prompt: "Avenford wants its server to choose the assistant and supply the caller’s first name before the greeting. Which inbound event should the phone number’s server handle?",
      choices: [
        "end-of-call-report",
        "assistant-request",
        "speech-update",
      ],
      answer: 1,
      explanation: "Use the phone number’s assistant-request flow to return the assistant selection and any per-call variables before the conversation begins.",
    },
  ],
  6: [
    {
      prompt: "Avenford wants to test whether its assistant calls the verification tool at one specific point in a scripted conversation. Which feature fits that check?",
      choices: [
        "A Board",
        "A post-call structured output",
        "An Eval",
      ],
      answer: 2,
      explanation: "An Eval checks the assistant’s decision at a specified point. A Simulation can test whether the whole conversation reaches an expected outcome.",
    },
  ],
} satisfies Record<number, Question[]>
