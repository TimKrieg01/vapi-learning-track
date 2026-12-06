# Chapter 3: Tools

Tools give an assistant a way to take action or retrieve information during a conversation. The assistant's language model (LLM) uses each tool's name, description, and input schema to decide when to call it and what arguments to supply. Vapi then runs the built-in action, sends an HTTP request, or dispatches the call to your application, depending on the tool type. Saved tools attach to the assistant through `model.toolIds`. Inline tool definitions go in `model.tools`. [Tools overview](https://docs.vapi.ai/tools/)

Avenford starts with one assistant. It can look up an existing claim or take a new one, but first it needs a verification result from Avenford’s backend. We’ll use that same result to gate the handoff in Chapter 4.

## Built-in tools

Vapi provides tools for common call and conversation actions. The tool's behavior and required settings depend on the action.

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
| [API Request](https://docs.vapi.ai/tools/api-request) | Call an existing HTTPS API directly, such as an claim status endpoint. | Vapi sends the configured method, URL, headers, and body, then waits for its response. A successful JSON response becomes the tool result. |
| [Function](https://docs.vapi.ai/tools/custom-tools) | Use your own handler when the tool needs Vapi call context, custom logic, asynchronous execution, or a browser integration. | A server-side handler receives a Vapi `tool-calls` webhook. It can run synchronously or asynchronously. A client-side Function tool uses a Web SDK event. |
| [MCP](https://docs.vapi.ai/tools/mcp) | Connect an assistant to an MCP server when you want to expose the tools that server provides. | At the start of each call, Vapi fetches the server's available tools and presents them to the model as normal tools. When the model selects one, Vapi sends the invocation to the MCP server and returns its result. Configure the server URL and, when needed, authentication. |

Choose an MCP tool when the MCP server owns the capabilities and tool definitions. Choose a Function tool when your application needs to implement Vapi's `tool-calls` webhook, or an API Request tool for a direct HTTPS request. [API Request vs. Function](https://docs.vapi.ai/tools/api-request-vs-function) · [MCP tool configuration](https://docs.vapi.ai/tools/mcp/configure)

### Asynchronous Function tools

Set top-level `async: true` on a Function tool when the action can continue without its result. Vapi resolves the tool call immediately with the generic result `Success.` and the assistant can continue its turn without waiting for the server operation to finish. The eventual webhook response is not used as the tool result. Use synchronous execution when the LLM needs the server's returned data to answer accurately. [Async Function behavior](https://docs.vapi.ai/tools/custom-tools-troubleshooting#async-vs-sync-behavior)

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

The current tool schema exposes `async` on Function tools. API Request tools wait for the configured HTTP endpoint and do not expose this flag; use a Function tool when execution must be dispatched without waiting for the result. The Handoff tool schema also does not expose `async`; a handoff changes which assistant handles the conversation rather than running a background function. [Create Tool API reference](https://docs.vapi.ai/api-reference/tools/create) · [API Request vs. Function](https://docs.vapi.ai/tools/api-request-vs-function)

### Client-side tools for web applications

A client-side tool is a Function tool with no server URL. Instead of sending a webhook to a server, Vapi sends the `tool-calls` event to the browser through the Web SDK. Set `async: true`; the client tool is a fire-and-forget action, and Vapi does not wait for a browser result. Subscribe to the event with `clientMessages: ["tool-calls"]`. [Client-side tools](https://docs.vapi.ai/tools/client-side-websdk)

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

The browser handles the event and performs the UI action. The immediate `Success.` result only confirms that Vapi resolved the asynchronous tool call; it does not tell the LLM what the browser actually did. The assistant can therefore get another turn before the UI action completes. Prompt the assistant to describe the action as started, not completed, until the application reports the outcome.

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

After the website action finishes, the Web SDK can add its outcome to the conversation with `vapi.send({ type: "add-message", message: { role, content } })`. This adds context; it is not a result returned to the original tool call. By default, the new message triggers an assistant response. Set `triggerResponseEnabled: false` to add context silently so the LLM can use it on its next turn. For example, the app can report that the panel opened successfully or explain that the requested item was unavailable.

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

This pattern fits browser actions such as changing a page, opening a panel, or reading client-side state. If the assistant must reason over a tool's returned data before continuing, use a synchronous server-based Function tool or API Request tool instead. For server-driven live call control, see [Chapter 2: Assistants](./02-assistants.md#live-listening-and-call-control).

## Anatomy of an API Request tool

The tool name and description tell the model what the tool does and when to call it. The remaining fields tell Vapi how to build the HTTP request and handle its response.

| Dashboard setting | Configuration field | What it controls |
| --- | --- | --- |
| Tool Name and Description | `name`, `description` | The name the model calls and instructions on when to use the tool. |
| Request URL and Method | `url`, `method` | The destination and HTTP verb, such as `POST`. |
| Authorization | `credentialId` | The saved credential Vapi uses to authenticate to the destination. |
| Request Headers | `headers.properties` | Custom HTTP headers. Each configured header can have a fixed value or a Liquid template. |
| Request Body | `body.properties`, `body.required` | The JSON Schema the model sees. It defines what the model fills in. |
| Static Body Fields | Top-level `parameters` | Key/value pairs Vapi adds after the model supplies its arguments. |
| Response Body | `variableExtractionPlan.schema` | Fields to copy from the JSON response into call variables under the same names. |
| Aliases | `variableExtractionPlan.aliases` | Liquid expressions that copy, rename, or transform response values into call variables. |

Liquid resolves at execution time in the request URL, configured header values, and static body field values. The Request Body schema describes the values the model should generate. For endpoint authentication, **Integrations → Server Configuration** offers saved Custom Credentials for bearer tokens, HMAC signatures, and OAuth 2.0 client credentials. An API Request tool references one with `credentialId`. Use the credential for secrets and custom headers for request metadata. [Configure API requests](https://docs.vapi.ai/tools/api-request/configuration) · [Server authentication](https://docs.vapi.ai/server-url/server-authentication#creating-custom-credentials)

### Request Body and Static Body Fields

Use **Request Body** for values that depend on what the caller asks for. Use **Static Body Fields** for values the application already knows or Vapi can resolve from the call. Both contribute fields to the same outgoing JSON body.

In this claim lookup, `body.properties` describes what the model can fill in. It defines an claim reference and an optional `detail` chosen from an `enum`. The `body.required` list makes the claim reference mandatory. The top-level `parameters` array defines the fixed source and where to get the call ID.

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

For a caller who says “What’s the status of claim CL-4821?”, the two definitions produce these values at execution time.

| From Request Body | From Static Body Fields |
| --- | --- |
| The model supplies `claimReference: "CL-4821"` and `detail: "status"`. | Vapi adds `source: "vapi"` and resolves the call ID from the active call. The model does not need to supply either value. |

Vapi merges those values into a single HTTP body. If the same key appears on both sides, the Static Body Fields value wins. The configured `X-Call-Type` is sent separately as an HTTP header.

**API Request tool — HTTP body sent to the claims API**

```json
{
  "claimReference": "CL-4821",
  "detail": "status",
  "source": "vapi",
  "callId": "00000000-0000-4000-8000-000000000001"
}
```

Use the call ID to correlate backend work across tool requests. For example, a backend can key a short-lived Redis record or database row by call ID to cache lookups or track which identity has been verified for that call. The backend owns and checks that state before returning protected data. The ID identifies the call. A verification flow establishes the caller's identity. [Request body schema](https://docs.vapi.ai/tools/api-request/configuration#define-model-generated-request-values) · [Static parameters](https://docs.vapi.ai/tools/static-variables-and-aliases/static-parameters) · [Server events](https://docs.vapi.ai/server-url/events)

### How the same values reach a Function tool

The same claim lookup can run through a server-side Function tool. Its model-facing fields are `function.name` and `function.description`, and the input schema moves to `function.parameters`. The top-level `parameters` still adds `source` and `callId` to the model's arguments.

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

In the API Request example, the claims API reads `claimReference` directly from the HTTP body. In the Function example, your webhook reads it from `message.toolCallList[0].function.arguments` for the single tool call shown. The envelope also provides the tool name, tool call ID, and call context. A synchronous handler can use the name to dispatch the lookup and returns a result matched to the tool call ID. The explicit `callId` argument is included here to make the two requests comparable. The Function webhook already carries it as `message.call.id`. [Function tool request and response format](https://docs.vapi.ai/tools/custom-tools#request-format-understanding-the-tool-call-request) · [API Request vs. Function](https://docs.vapi.ai/tools/api-request-vs-function)

Vapi sends a server-side Function tool's webhook as a POST to the selected server URL, such as the tool's `server.url`. Custom headers and authentication are configured on that server object, for example `server.headers` and `server.credentialId`. [Server URL settings](https://docs.vapi.ai/server-url/setting-server-urls)

### Response Body and Aliases

The API Request tool's JSON response is available to the model as a tool result. Response extraction is useful when a specific value also needs to become a call variable for a later tool. For example, suppose the endpoint returns the following response.

```json
{
  "authenticated": true,
  "claim": { "status": "under_review" }
}
```

**Response Body** selects fields by name and type. The `schema` below copies the Boolean `authenticated` into a call variable also named `authenticated`. **Aliases** lets you choose a different name and use Liquid to reach nested fields or transform values. Here, `$` refers to the parsed response body. The two options can be used together. [Use response data](https://docs.vapi.ai/tools/api-request/response-data) · [Extract and chain values](https://docs.vapi.ai/tools/static-variables-and-aliases/extract-and-chain)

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

The top-level `parameters` array works on both API Request and Function tools. Vapi resolves its Liquid values on the server and merges them after model-generated arguments, so a configured parameter wins if the model supplies the same key. The value's source still determines whether it can be trusted. [Set static parameters](https://docs.vapi.ai/tools/static-variables-and-aliases/static-parameters)

| Source | What it can establish |
| --- | --- |
| Vapi or a trusted backend, such as `call.id` or a value set by your server in `assistantOverrides.variableValues` | Call context or server-owned state. A call ID correlates requests to a call. Caller ID can help find an account, but caller identity needs its own verification. |
| Caller speech and conversation text, such as `messages` and `transcript` | What the caller said or asked for. Validate it as you would input from a form. |
| Model-generated arguments and values extracted from the conversation | Inputs such as an claim reference or requested action. Treat these as untrusted for authorization. |
| An alias copied from a tool result | The value inherits the trust of the tool that produced it. A backend-computed verification decision can be used as a gate. An echoed argument or an LLM inference cannot establish identity. |

Aliases copy response fields into call variables. The original tool response can still be visible to the model, so keep credentials and authentication secrets on the server. [Tool variable trust tiers](https://docs.vapi.ai/tools/static-variables-and-aliases/how-variables-work#the-variable-bag) · [Extract and chain values](https://docs.vapi.ai/tools/static-variables-and-aliases/extract-and-chain)

## Tool rejection plan

`rejectionPlan` is a per-tool check Vapi evaluates before execution. The tool is rejected when every top-level condition matches. Conditions can check recent messages with a regular expression, evaluate a Liquid expression, or group checks with AND or OR. A Liquid rejection condition outputs exactly `true` to match or `false` to leave execution allowed. An empty plan leaves the tool unrestricted. [Tool rejection plan schema](https://docs.vapi.ai/tools/tool-rejection-plan#schema)

### Example: Verify the caller before taking a claim

Jordan wants to file a claim. Avenford’s backend runs the identity verification flow. The assistant calls the verification status tool to check the outcome and save a call variable. A separate claim-intake tool can run only after successful verification. Apply the same gate to any other tool that accesses protected data or takes a protected action.

**Verification tool.** This partial API Request tool configuration sends Vapi's call ID as a static parameter. The endpoint looks up the verification state for that call and returns a JSON boolean such as `{"authenticated": true}` only when verification has succeeded. The alias stores that boolean decision as a call variable with one of two explicit values, `verified` or `unverified`.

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

**Protected tool.** Add this fragment to Avenford’s claim-intake tool. The same gate works on other protected API Request and Function tools. The condition rejects the call when `callerVerification` is missing, unverified, or any value other than the exact marker `verified`. The protected endpoint is reached only after the verification tool has returned a successful decision and the alias has been set.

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

Reserve `callerVerification` for the verification tool. Keep it out of model-facing schemas and other variable writers, including handoff extraction. The destination API or Function handler must authenticate the incoming request and independently look up the verified identity for the call, check that verification is still valid, and authorize the requested account or action. The alias controls tool execution inside Vapi. GPT-Live assistants skip `rejectionPlan`, so their enforcement happens in the backend. [Extract and chain values](https://docs.vapi.ai/tools/static-variables-and-aliases/extract-and-chain) · [GPT-Live tool behavior](https://docs.vapi.ai/gpt-live/tools)

## Tool messages

The tool's `messages` array can supply fixed speech or guide the model's response around execution. Available options can vary by tool type.

| Message type | When it applies |
| --- | --- |
| `request-start` | When the tool starts. A fixed acknowledgment can tell the caller what the assistant is doing. |
| `request-response-delayed` | When the response takes longer than `timingMilliseconds`. |
| `request-complete` | When the tool finishes successfully. |
| `request-failed` | When execution fails. |

Where supported, `blocking: true` on a fixed start message makes execution wait for the message to finish. With `blocking: false`, execution can begin while the message plays. [Function tool messages](https://docs.vapi.ai/tools/custom-tools#step-3-configure-messages) · [API Request tool messages](https://docs.vapi.ai/tools/api-request/reliability)

### Guide the response after success or failure

Both API Request tools and Function tools use the shared `ToolMessageComplete` and `ToolMessageFailed` schemas, which allow `role: "system"`. This applies to synchronous and asynchronous Function tools. The role defaults to `assistant`, which speaks the configured content as written. With `system`, Vapi passes the content as a hint to the model alongside the tool result, and the model generates the spoken response using that result and conversation context. The API schema defines the role for these two message types, so use it when the tool result should guide what the model says next. [Tool message schemas](https://docs.vapi.ai/api-reference/tools/create) · [API Request reliability guide](https://docs.vapi.ai/tools/api-request/reliability#keep-the-caller-informed)

For Avenford's claim lookup, the success message tells the model to summarize the returned status. The failure message tells it how to recover without guessing the status.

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

For Function and Handoff tools, `bot_say` lets the model generate a message tailored to the current call. It belongs in `function.parameters.properties`, alongside the tool's regular arguments. A description tells the model what the message should say. Adding it to `required` asks the model to supply it each time.

A `request-start` entry controls the tool's separate start message. The distinction matters when the tool also supplies `bot_say`.

| `request-start` configuration | What the caller hears |
| --- | --- |
| Entry present with `"content": ""` | Vapi suppresses the start filler. If the tool call includes a non-empty `bot_say`, the caller hears that dynamic message only at the start. |
| Entry omitted, including when `messages` is omitted | The tool's default behavior applies. Vapi may add a filler like “One moment,” even if it already spoke `bot_say`. |
| Entry present with non-empty `content` | The caller can hear both the dynamic `bot_say` message and the configured start message. |

If `bot_say` is missing or blank, Vapi skips the dynamic message. An explicit empty `request-start` still suppresses the filler, while an omitted entry leaves the default behavior in place. Other message entries, such as `request-failed`, can stay in the array. [Dynamic tool message configuration](https://docs.vapi.ai/tools/dynamic-tool-messages)

This partial Function tool configuration asks the model for the caller's claim reference and a short acknowledgment. It uses an explicit empty start entry so the acknowledgment comes from `bot_say`.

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

**A non-empty `bot_say` delays execution until the assistant finishes speaking.** The caller cannot interrupt that message. Vapi removes the spoken `bot_say` value from the arguments before running the tool, so the handler in this example receives the claim reference. Keeping the acknowledgment short limits the delay before the lookup starts. [Dynamic tool messages and supported tools](https://docs.vapi.ai/tools/dynamic-tool-messages)

## Tool versioning

Saved tools are versioned independently of assistants. A saved tool set to **Latest** follows the newest published tool version. A tool pinned to a numbered version, such as **v3**, keeps using that version until the assistant's selection changes and is published. Inline definitions in `model.tools` are part of the assistant configuration. [Assistant and tool versioning](https://docs.vapi.ai/assistants/versioning/versioning-with-assistants-and-tools#how-version-pinning-works)

## Check your understanding

<ChapterQuiz :chapter="3" />
