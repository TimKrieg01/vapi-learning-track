# Chapter 3: Tools

Jordan asks, “Can you check my claim?” The model can understand the question. To look up the answer, give it a tool. The tool’s name, description, and input schema help the model decide when to call it and what to send. Vapi then runs the built-in action, makes an HTTP request, or dispatches the call to your application. Reference a saved tool by ID in `model.toolIds`, or define a transient tool inline in `model.tools`. [Tools overview](https://docs.vapi.ai/tools/)

Let’s give Avenford’s assistant a way to look up an existing claim or take a new one. Before it goes ahead, it needs Avenford’s backend to verify the caller. You’ll reuse that same decision when you build a handoff in Chapter 4.

### Connect a tool and try it on a call

Start with a read-only lookup in a test environment. Give the tool a specific name, such as `lookup_claim`, and describe when to use it. Tell the assistant to ask for a missing reference, call the lookup when the caller asks for a status, and explain what happened if the tool fails. Leave the actual identity and account checks to the backend.

1. Create a saved tool with the relevant configuration below using the [Create Tool API](https://docs.vapi.ai/api-reference/tools/create). Keep the returned ID. Use a test endpoint and invented claim records to start.
2. Add the ID to the assistant’s `model.toolIds`. To keep a definition inside one assistant, put it in `model.tools` instead. Keep the assistant’s existing model and prompt when editing its configuration, and publish the version you want to test.
3. Use **Talk** and ask for the status of a test claim. In **Logs → Calls**, inspect what arguments the assistant sent, what the endpoint returned, and what the caller heard. If the tool wasn’t called, check the instructions and the tool description. If the right call went out but the answer was wrong, inspect the endpoint’s result and how the model used it. [Call logs](https://docs.vapi.ai/observability/logs/call-logs)

## Built-in tools

Start with what the caller needs. If they’re done, the assistant can hang up. If they need a specialist or another phone line, it can hand off or transfer. Vapi has built-in tools for these actions, each with its own settings.

| Tool | When to use it |
| --- | --- |
| [Transfer Call](https://docs.vapi.ai/tools/transfer-call) | Route the call to a phone number or SIP URI. |
| [Hang Up](https://docs.vapi.ai/tools/hang-up) | End the call when the conversation is complete. |
| [Handoff](https://docs.vapi.ai/squads/handoff) | Pass the conversation to another assistant with context. |
| [Voicemail](https://docs.vapi.ai/tools/voicemail-tool) | Let the assistant handle an answering machine during an outbound call. |
| [Send Text](https://docs.vapi.ai/tools/send-text) | Send an SMS, such as a confirmation, from a supported Twilio number. |
| [DTMF](https://docs.vapi.ai/tools/dtmf) | Send keypad tones to another phone system, such as an IVR menu. |
| [SIP Request](https://docs.vapi.ai/tools/sip-request) | Send a SIP message on an active SIP call. |
| [Query](https://docs.vapi.ai/knowledge-base/using-query-tool) | Retrieve relevant information from a knowledge base. |

## API Request and Function tools

| Tool | When to use it | How it runs |
| --- | --- | --- |
| [API Request](https://docs.vapi.ai/tools/api-request) | Call an existing HTTPS endpoint, such as a claim status API. | Vapi sends the method, URL, headers, and body you configure. A successful JSON response becomes the tool result. |
| [Function](https://docs.vapi.ai/tools/custom-tools) | Use your own handler when the tool needs Vapi call context, custom logic, asynchronous execution, or a browser integration. | A server-side handler receives a Vapi `tool-calls` webhook. It can run synchronously or asynchronously. A client-side Function tool uses a Web SDK event. |
| [MCP](https://docs.vapi.ai/tools/mcp) | Connect an assistant to an MCP server when you want to expose the tools that server provides. | At the start of each call, Vapi fetches the server's available tools and presents them to the model as normal tools. When the model selects one, Vapi sends the invocation to the MCP server and returns its result. Configure the server URL and, when needed, authentication. |

Already have an HTTPS endpoint? Start with an API Request tool. Use a Function tool when you need your application to handle Vapi’s `tool-calls` event. If an MCP server already defines the tools you want, connect that server and let Vapi discover them. [API Request vs. Function](https://docs.vapi.ai/tools/api-request-vs-function) · [MCP tool configuration](https://docs.vapi.ai/tools/mcp/configure)

### Asynchronous Function tools

Suppose Jordan asks you to refresh a dashboard while the call continues. Set top-level `async: true` on a Function tool when the assistant can carry on without the result. Vapi returns a generic `Success.` immediately and leaves the operation running. The eventual webhook response doesn’t become the tool result. If the assistant needs returned data to answer, use a synchronous tool. [Async Function behavior](https://docs.vapi.ai/tools/custom-tools-troubleshooting#async-vs-sync-behavior)

```json
{
  "type": "function",
  "async": true,
  "function": {
    "name": "refresh_dashboard",
    "description": "Start refreshing the customer's dashboard in the browser.",
    "parameters": { "type": "object", "properties": {} }
  }
}
```

Reach for a Function tool when you need that `async` switch. An API Request tool waits for the endpoint’s response and has no `async` flag. A Handoff tool has no such flag either. It changes who handles the live conversation. [Create Tool API reference](https://docs.vapi.ai/api-reference/tools/create) · [API Request vs. Function](https://docs.vapi.ai/tools/api-request-vs-function)

### Client-side tools for web applications

What if the action belongs in the browser, like opening a claim panel? Define a Function tool without a server URL. Put `tool-calls` in `clientMessages` to subscribe through the Web SDK. Set `async: true` because Vapi dispatches the event and keeps going without a result from the browser. [Client-side tools](https://docs.vapi.ai/tools/client-side-websdk)

```json
{
  "type": "function",
  "async": true,
  "function": {
    "name": "show_claim_status",
    "description": "Show the claim status panel in the web application.",
    "parameters": {
      "type": "object",
      "properties": {
        "claimReference": { "type": "string" }
      },
      "required": ["claimReference"]
    }
  }
}
```

When the event arrives, let your app perform the UI action. The immediate `Success.` means Vapi resolved the tool call. The browser may still be opening the panel. Ask the assistant to say it’s starting the action and wait for the app’s outcome before saying it’s done.

```mermaid
sequenceDiagram
  participant LLM as Assistant LLM
  participant V as Vapi
  participant Web as Web SDK / application
  LLM->>V: Calls async Function tool
  V-->>LLM: Immediate generic Success result
  V-->>Web: tool-calls client event
  LLM->>LLM: Continues turn without browser outcome
  Web->>Web: Performs UI action
  Web->>V: add-message with action outcome
  V->>LLM: Adds context and optionally triggers a response
```

Once the panel opens, tell the assistant what happened with `vapi.send({ type: "add-message", message: { role, content } })`. That message joins the conversation as new context. The original tool call still has its own result. By default the new message triggers a reply. To save it for the next turn, set `triggerResponseEnabled: false`. You can use the same flow to tell the assistant when an item was unavailable.

```js
vapi.send({
  type: "add-message",
  message: {
    role: "system",
    content: "The claim status panel is now open and shows claim CL-4821 as under review."
  },
  triggerResponseEnabled: false
});
```

[Inject data during a call](https://docs.vapi.ai/tools/client-side-websdk#inject-data-during-the-call) · [Add-message control](https://docs.vapi.ai/calls/call-features#add-a-message-to-the-conversation)

Use this pattern to open a panel, change a page, or read browser state. When the assistant needs the tool’s data before it can continue, reach for a synchronous server-side Function tool or an API Request tool. For live call control from your server, see [Chapter 2: Assistants](./02-assistants.md#live-listening-and-call-control).

## Anatomy of an API Request tool

Let’s follow a claim lookup from the model to your API. You’ll give the model a name and a description so it knows when to ask for the lookup. The other fields tell Vapi what to send to the API and what to pull out of the response.

| Configuration field | What you use it for |
| --- | --- |
| `name`, `description` | Give the model the name to call and tell it when to call it. |
| `url`, `method` | Choose where the request goes and the HTTP verb, such as `POST`. |
| `credentialId` | Use a saved credential to authenticate the request. |
| `headers.properties` | Add custom headers with fixed values or Liquid templates. |
| `body.properties`, `body.required` | Describe the values the model can fill in and which ones it must supply. |
| Top-level `parameters` | Add values after the model supplies its arguments. |
| `variableExtractionPlan.schema` | Copy named fields from the JSON response into call variables. |
| `variableExtractionPlan.aliases` | Use Liquid to copy, rename, or transform a response value into a call variable. |

Liquid resolves when the tool runs, including in the URL, configured header values, and static body values. Use the body schema for values you want the model to supply. For authentication, put bearer tokens, HMAC signatures, or OAuth 2.0 client credentials in a saved Custom Credential and reference it with `credentialId`. Use custom headers for request metadata. [Configure API requests](https://docs.vapi.ai/tools/api-request/configuration) · [Server authentication](https://docs.vapi.ai/server-url/server-authentication#creating-custom-credentials)

### Request Body and Static Body Fields

Some values come from the caller. Others, like the active call ID, are already available to your application or to Vapi. Put the first group in the `body` schema and the second in top-level `parameters`. Vapi combines both in a single JSON body.

For a claim lookup, ask the model for a claim reference and let it choose an optional level of `detail` from an `enum`. Make the reference mandatory in `body.required`. Use `parameters` to supply the fixed source and resolve the call ID.

```json
{
  "type": "apiRequest",
  "name": "lookup_claim",
  "description": "Check a claim's status when the caller provides its reference.",
  "url": "https://example.com/voice/claim-status",
  "method": "POST",
  "headers": {
    "type": "object",
    "properties": {
      "X-Call-Type": { "type": "string", "value": "{{ call.type }}" }
    }
  },
  "body": {
    "type": "object",
    "properties": {
      "claimReference": {
        "type": "string",
        "description": "The claim reference provided by the caller."
      },
      "detail": {
        "type": "string",
        "description": "The detail the caller asks for.",
        "enum": ["status", "next_step"]
      }
    },
    "required": ["claimReference"]
  },
  "parameters": [
    { "key": "source", "value": "vapi" },
    { "key": "callId", "value": "{{ call.id }}" }
  ]
}
```

Now imagine Jordan asks, “What’s the status of claim CL-4821?” Here’s how those values come together when the tool runs.

| From Request Body | From Static Body Fields |
| --- | --- |
| The model supplies `claimReference: "CL-4821"` and `detail: "status"`. | Vapi adds `source: "vapi"` and resolves the call ID from the active call. The model does not need to supply either value. |

Vapi combines the two sets of values into one HTTP body. When both supply the same key, the value from top-level `parameters` wins. The `X-Call-Type` header travels separately.

**API Request tool — HTTP body sent to the claims API**

```json
{
  "claimReference": "CL-4821",
  "detail": "status",
  "source": "vapi",
  "callId": "00000000-0000-4000-8000-000000000001"
}
```

Your backend can use the call ID to connect related requests, such as in a short-lived Redis record or database row. It can store which identity it verified for that call and check that state before returning protected data. The call ID tells you which call it is. Verification tells you who the caller is. [Request body schema](https://docs.vapi.ai/tools/api-request/configuration#define-model-generated-request-values) · [Static parameters](https://docs.vapi.ai/tools/static-variables-and-aliases/static-parameters) · [Server events](https://docs.vapi.ai/server-url/events)

### How the same values reach a Function tool

Now run the same lookup through a server-side Function tool. Name and describe it under `function`. The inputs the model sees go in `function.parameters`, and the top-level `parameters` still supplies the source and call ID.

**Function tool — HTTP body sent to the webhook (excerpt)**

```json
{
  "message": {
    "type": "tool-calls",
    "call": {
      "id": "00000000-0000-4000-8000-000000000001"
    },
    "toolCallList": [
      {
        "id": "toolu_lookup_01",
        "type": "function",
        "function": {
          "name": "lookup_claim",
          "arguments": {
            "claimReference": "CL-4821",
            "detail": "status",
            "source": "vapi",
            "callId": "00000000-0000-4000-8000-000000000001"
          }
        }
      }
    ]
  }
}
```

If you switch from API Request to Function, follow the values one level deeper. The claims API reads `claimReference` from the HTTP body. For this single Function tool call, your webhook reads it from `message.toolCallList[0].function.arguments`. The envelope also gives you the name, tool call ID, and call context. A synchronous handler can use the name to pick the lookup and match its result to the tool call ID. The example includes the call ID as an explicit argument for comparison. The webhook already carries it in `message.call.id`. [Function tool request and response format](https://docs.vapi.ai/tools/custom-tools#request-format-understanding-the-tool-call-request) · [API Request vs. Function](https://docs.vapi.ai/tools/api-request-vs-function)

Vapi posts the Function webhook to the selected server URL, such as `server.url` on the tool. Use that server object for settings like `server.headers` and `server.credentialId`. [Server URL settings](https://docs.vapi.ai/server-url/setting-server-urls)

### Response Body and Aliases

Once the claims API replies, the model can see its JSON response as the tool result. What if you need part of that response later in the call? Save it as a call variable. Suppose the endpoint returns this.

```json
{
  "authenticated": true,
  "claim": { "status": "under_review" }
}
```

Use `variableExtractionPlan.schema` to copy a field by name and type. Here it saves the Boolean `authenticated` under the same name. Use `variableExtractionPlan.aliases` when you need a different name, a nested value, or a transformation. In the Liquid expression, `$` is the parsed response body. You can use the two options together. [Use response data](https://docs.vapi.ai/tools/api-request/response-data) · [Extract and chain values](https://docs.vapi.ai/tools/static-variables-and-aliases/extract-and-chain)

```json
{
  "variableExtractionPlan": {
    "schema": {
      "type": "object",
      "properties": {
        "authenticated": { "type": "boolean" }
      }
    },
    "aliases": [
      { "key": "userAuthenticated", "value": "{{ $.authenticated }}" },
      { "key": "claimStatus", "value": "{{ $.claim.status }}" }
    ]
  }
}
```

## Trust boundaries for tool inputs

Suppose the model supplies a call ID and you’ve also set that key in top-level `parameters`. For both API Request and Function tools, Vapi resolves the Liquid on the server and applies the configured value last. Before trusting a value, check where it came from. [Set static parameters](https://docs.vapi.ai/tools/static-variables-and-aliases/static-parameters)

| Source | What it can establish |
| --- | --- |
| Vapi or a trusted backend, such as `call.id` or a value set by your server in `assistantOverrides.variableValues` | Call context or server-owned state. A call ID correlates requests to a call. Caller ID can help find an account, but caller identity needs its own verification. |
| Caller speech and conversation text, such as `messages` and `transcript` | What the caller said or asked for. Validate it as you would input from a form. |
| Model-generated arguments and values extracted from the conversation | Inputs such as an claim reference or requested action. Treat these as untrusted for authorization. |
| An alias copied from a tool result | The value inherits the trust of the tool that produced it. A backend-computed verification decision can be used as a gate. An echoed argument or an LLM inference cannot establish identity. |

An alias copies a response field into a call variable, and the original response can still be visible to the model. Keep credentials and authentication secrets on your server. [Tool variable trust tiers](https://docs.vapi.ai/tools/static-variables-and-aliases/how-variables-work#the-variable-bag) · [Extract and chain values](https://docs.vapi.ai/tools/static-variables-and-aliases/extract-and-chain)

## Tool rejection plan

Want Vapi to catch a tool call before it runs? Add a `rejectionPlan`. Vapi rejects the call when every top-level condition matches. You can check recent messages with a regular expression, run a Liquid expression, or group checks with AND or OR. Have a Liquid condition output exactly `true` to match or `false` to let the tool proceed. An empty plan leaves the tool unrestricted. [Tool rejection plan schema](https://docs.vapi.ai/tools/tool-rejection-plan#schema)

### Example: Verify the caller before taking a claim

Imagine Jordan asks to start a claim. Avenford’s backend verifies their identity, and the assistant calls a status tool to check the outcome and save a call variable. The intake tool can then use that decision as a gate. Use the same pattern for any other tool that touches protected data or takes a protected action.

Start with the verification tool. Pass Vapi’s call ID as a static parameter so your endpoint can look up the verification state. It should return `{"authenticated": true}` only when verification succeeded. Use an alias to turn the Boolean into an explicit call variable, `verified` or `unverified`.

```json
{
  "type": "apiRequest",
  "name": "check_caller_verification",
  "method": "POST",
  "url": "https://example.com/voice/verification-status",
  "parameters": [
    { "key": "callId", "value": "{{ call.id }}" }
  ],
  "variableExtractionPlan": {
    "aliases": [
      {
        "key": "callerVerification",
        "value": "{% if $.authenticated == true %}verified{% else %}unverified{% endif %}"
      }
    ]
  }
}
```

Now give the claim-intake tool its gate. This fragment works on protected API Request and Function tools. If `callerVerification` is missing or anything other than `verified`, Vapi rejects the attempt before it reaches the protected endpoint.

```json
{
  "parameters": [
    { "key": "callId", "value": "{{ call.id }}" }
  ],
  "rejectionPlan": {
    "conditions": [
      {
        "type": "liquid",
        "liquid": "{% if callerVerification == 'verified' %}false{% else %}true{% endif %}"
      }
    ]
  }
}
```

Keep `callerVerification` reserved for the verification tool. Leave it out of model-facing schemas and other places that write variables, including handoff extraction. When the protected request arrives, your API or handler should authenticate it, look up the verified identity for the call, check that it’s still valid, and decide whether that identity can take the requested action. The alias gates the tool inside Vapi. For GPT-Live assistants, which skip `rejectionPlan`, enforce the gate in your backend. [Extract and chain values](https://docs.vapi.ai/tools/static-variables-and-aliases/extract-and-chain) · [GPT-Live tool behavior](https://docs.vapi.ai/gpt-live/tools)

## Design a caller identity verification flow

> **TODO for the learning track owner.** Add a walkthrough for verifying Jordan before opening up protected claim actions. Cover a flow that checks account details and a stronger flow that asks for a separate authentication factor. Show how Avenford’s backend verifies the caller, how the assistant receives the result, and what happens when verification fails. Chapter 4 will reuse that result for the handoff.

## Tool messages

When an assistant starts a lookup, a brief “I’ll check that for you” can help the caller follow along. Use the tool’s `messages` array to give it words to say or guidance on how to respond. Which options you can use depends on the tool type.

| Message type | When it applies |
| --- | --- |
| `request-start` | When the tool starts. A fixed acknowledgment can tell the caller what the assistant is doing. |
| `request-response-delayed` | When the response takes longer than `timingMilliseconds`. |
| `request-complete` | When the tool finishes successfully. |
| `request-failed` | When execution fails. |

If you want the caller to hear a fixed start message in full before the tool runs, set `blocking: true` where supported. With `blocking: false`, execution can begin while the message plays. [Function tool messages](https://docs.vapi.ai/tools/custom-tools#step-3-configure-messages) · [API Request tool messages](https://docs.vapi.ai/tools/api-request/reliability)

### Give a slow or failed request a way out

Jordan is still on the line while the claims service works. Give a synchronous lookup a `timeoutSeconds` that fits the wait you’re comfortable asking the caller to sit through. Use `request-response-delayed` with `timingMilliseconds` to let them know the lookup is still running. In `request-failed`, give them a clear next step if the lookup fails.

Try a known claim first, then an unavailable endpoint. An API Request tool can fail on a non-success response or when its timeout expires. It doesn’t automatically retry those failures. If you retry a read-only lookup in your service, keep the retries within the time budget. Before repeating an operation that writes a claim, check the first attempt’s outcome or have your backend deduplicate it. The caller shouldn’t end up with two claims because the first response was slow. [API Request reliability](https://docs.vapi.ai/tools/api-request/reliability)

### Guide the response after success or failure

You can give the model guidance after a tool runs by using `role: "system"` on `ToolMessageComplete` or `ToolMessageFailed`. API Request tools and both synchronous and asynchronous Function tools share these schemas. The default `assistant` role speaks the configured text as written. With `system`, the model gets the text as guidance along with the tool result and writes a reply that fits the conversation. [Tool message schemas](https://docs.vapi.ai/api-reference/tools/create) · [API Request reliability guide](https://docs.vapi.ai/tools/api-request/reliability#keep-the-caller-informed)

Back on the Avenford call, tell the assistant how to summarize a status when the lookup succeeds. If the request fails, give it a way to help Jordan without guessing the status.

```json
{
  "messages": [
    {
      "type": "request-complete",
      "role": "system",
      "content": "Summarize the claim status and any next step from the lookup result. If no claim matched, ask the caller to confirm the reference."
    },
    {
      "type": "request-failed",
      "role": "system",
      "content": "Tell the caller that you couldn't check the claim status right now. Offer to try the lookup again."
    }
  ]
}
```

### Dynamic start messages with `bot_say`

Want the assistant to say what it’s checking on this particular call? For Function and Handoff tools, put `bot_say` alongside the regular arguments in `function.parameters.properties`. Describe what the message should say. To ask the model to supply it each time, also list it in `required`.

Now decide what else the caller should hear at the start. The `request-start` entry controls a separate message, so its value matters when you use `bot_say` too.

| `request-start` configuration | What the caller hears |
| --- | --- |
| Entry present with `"content": ""` | Vapi suppresses the start filler. If the tool call includes a non-empty `bot_say`, the caller hears that dynamic message only at the start. |
| Entry omitted, including when `messages` is omitted | The tool's default behavior applies. Vapi may add a filler like “One moment,” even if it already spoke `bot_say`. |
| Entry present with non-empty `content` | The caller can hear both the dynamic `bot_say` message and the configured start message. |

If the model leaves `bot_say` blank, there’s no dynamic message. An empty `request-start` still suppresses the filler, while omitting that entry keeps the default behavior. You can leave other entries such as `request-failed` in the array. [Dynamic tool message configuration](https://docs.vapi.ai/tools/dynamic-tool-messages)

For the claim lookup, ask the model for the reference and a short acknowledgment. Give `request-start` empty content so `bot_say` supplies the acknowledgment.

```json
{
  "type": "function",
  "function": {
    "name": "lookup_claim",
    "description": "Look up a claim when the caller provides its reference.",
    "parameters": {
      "type": "object",
      "properties": {
        "claimReference": {
          "type": "string",
          "description": "The claim reference provided by the caller."
        },
        "bot_say": {
          "type": "string",
          "description": "Briefly acknowledge the lookup in the caller's language, without trailing punctuation."
        }
      },
      "required": ["claimReference", "bot_say"]
    }
  },
  "messages": [{ "type": "request-start", "content": "" }]
}
```

Keep that acknowledgment short. A non-empty `bot_say` delays execution until it finishes playing, and the caller can’t interrupt it. Vapi takes the spoken `bot_say` value out before running the tool, so your handler receives the claim reference. [Dynamic tool messages and supported tools](https://docs.vapi.ai/tools/dynamic-tool-messages)

## Tool versioning

When you publish a new tool version, decide who should pick it up. A saved tool set to **Latest** follows the latest published tool version. A tool pinned to **v3** stays there until you change the assistant’s selection and publish it. Inline tools in `model.tools` travel with the assistant’s own configuration. [Assistant and tool versioning](https://docs.vapi.ai/assistants/versioning/versioning-with-assistants-and-tools#how-version-pinning-works)

## Check your understanding

<ChapterQuiz :chapter="3" />
