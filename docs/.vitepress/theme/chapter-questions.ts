type Question = {
  prompt: string
  choices: [string, string, string]
  answer: 0 | 1 | 2
  explanation: string
}

export const chapterQuestions = {
  1: [
    {
      prompt: "Say you want to greet Jordan by name just for this call. The next caller should hear the standard greeting. How can you do that with Avenford’s saved assistant?",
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
      prompt: "You’ve switched Avenford to Deepgram Flux (flux-general-en) and left out startSpeakingPlan.smartEndpointingPlan. Who decides when Jordan finishes speaking?",
      choices: [
        "Deepgram Flux’s native end-of-turn detector",
        "Vapi’s transcript timing rules",
        "LiveKit’s turn detector",
      ],
      answer: 0,
      explanation: "Deepgram Flux supplies native end-of-turn events. With the plan omitted, Vapi uses those events if available and falls back to transcript timing if they are unavailable.",
    },
    {
      prompt: "Jordan hears “I found your claim” and cuts in before the assistant reads the reference CL-4821. The model generated both sentences and modelOutputInMessagesEnabled is true. What can the model see on the next turn?",
      choices: [
        "Only “I found your claim.”",
        "Neither sentence, because the caller interrupted.",
        "Both sentences, including the reference the caller didn’t hear.",
      ],
      answer: 2,
      explanation: "With the setting enabled, the generated text goes into model history. The caller heard only the audio that played before the interruption.",
    },
    {
      prompt: "Jordan is calling in, and your server knows their name before the greeting. The saved firstMessage uses {{ firstName }}. Where do you put the name in the assistant-request response?",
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
      prompt: "Jordan gives you a claim reference. Your API also needs the call ID from Vapi. Where do those two values go in the API Request tool’s configuration?",
      choices: [
        "headers.properties and variableExtractionPlan.aliases",
        "The model-facing body schema and the top-level parameters for static body fields",
        "function.parameters and serverMessages",
      ],
      answer: 1,
      explanation: "The model supplies values described by the Request Body schema. Vapi adds the top-level parameters configured as Static Body Fields.",
    },
    {
      prompt: "Your policy lookup returned policy.coverageTier. How would you save that value as memberTier for later in the call?",
      choices: [
        "A required Request Body property named memberTier",
        "A static parameter that reads memberTier",
        "A response alias named memberTier with the Liquid value {{ $.policy.coverageTier }}",
      ],
      answer: 2,
      explanation: "The alias uses the Liquid path to read the nested field and saves it under the new key memberTier.",
    },
    {
      prompt: "Suppose verification ran and saved callerVerification as unverified. The model tries to call the intake tool, which rejects any value other than verified. What happens?",
      choices: [
        "Vapi rejects the attempt before executing the intake tool.",
        "Vapi runs the tool because the verification tool ran at least once.",
        "Vapi runs the tool because the variable exists.",
      ],
      answer: 0,
      explanation: "The condition evaluates to true, so Vapi rejects the attempt. The verification tool must have saved the value 'verified' for this gate to allow execution.",
    },
    {
      prompt: "Your Function tool gets a non-empty bot_say but has no request-start entry. What might Jordan hear, and when can the tool begin?",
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
      prompt: "Jordan could hang up while Identification, Claims Intake, or the Policy Advisor is active. You want the same outcome field in each case. Where should you attach it?",
      choices: [
        "Only on the first member, because it starts the call.",
        "On the handoff tool that connects the members.",
        "On every possible ending assistant’s effective artifact plan, for example through a shared squad override.",
      ],
      answer: 2,
      explanation: "Configure every possible ending assistant’s effective artifact plan. An output attached only to the entry assistant can be missing after a handoff.",
    },
    {
      prompt: "Jordan needs the saved Policy Advisor. Does the call have to start in a squad for your assistant to hand off?",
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
      prompt: "When Jordan calls, you want your server to choose the assistant and pass along their name before the greeting. Which inbound event should the phone number’s server handle?",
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
      prompt: "You want to check one moment in a scripted call. Does the assistant call the verification tool here? Which feature would you use to test that?",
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
