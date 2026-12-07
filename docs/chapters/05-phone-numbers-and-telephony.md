# Chapter 5: Phone numbers and telephony

So far, you’ve played Jordan through **Talk** in the browser. Now give Jordan a number to dial. Start with one number and a route you can test yourself. Once that works, you can have your server choose who answers or have the assistant place an outbound call.

## Connect a number to the assistant

For an inbound test, create a Vapi number in the Dashboard. Free Vapi numbers use US area codes and support inbound calling. If you already have an appropriate number or need a different calling setup, import one from a supported provider such as Twilio or Telnyx, or connect a SIP trunk. Vapi handles the voice agent pipeline, and your phone provider or trunk handles the phone network connection. [Phone calling](https://docs.vapi.ai/phone-calling) · [Create Phone Number](https://docs.vapi.ai/api-reference/phone-numbers/create)

Pick the assistant or squad you want to answer under **Inbound Settings**. If you’re configuring the number from your backend, the request below is an example of assigning the saved assistant with `PATCH /phone-number/{id}`. For a squad, choose `squadId` in place of `assistantId` so its entry member answers.

```json
{
  "assistantId": "YOUR_ASSISTANT_ID"
}
```

Dial the number from a phone you control. Check that the greeting matches the published configuration and that you can hear and interrupt the assistant. Then check **Logs → Calls** for the test call. If nothing connects, first check whether Vapi recorded a call. A call record can help distinguish a routing problem from an issue getting the call to Vapi at all. [Update Phone Number](https://docs.vapi.ai/api-reference/phone-numbers/update) · [Troubleshoot call connections](https://docs.vapi.ai/calls/troubleshoot-call-connection-errors)

## Choose who answers when the call arrives

Imagine Avenford needs the same number to route callers differently outside business hours. Or maybe it has a trusted lookup that can supply a first name before the greeting. Configure the number with a `server.url` and leave the fixed assistant and squad unset in the saved routing configuration. On an inbound call, Vapi sends an `assistant-request`, and your server decides which configuration to return. Your endpoint has 7.5 seconds end to end to respond, so keep that lookup short. [Inbound server event](https://docs.vapi.ai/server-url/events#assistant-request) · [Assistant overrides](https://docs.vapi.ai/assistants/assistant-overrides)

Here’s a response that uses a saved assistant and supplies a name for the `{{ firstName }}` greeting from Chapter 2. Use a generic greeting when you don’t have a reliable name. A phone number can help your backend find a record. Keep the verification step before you share protected details.

```json
{
  "assistantId": "YOUR_ASSISTANT_ID",
  "assistantOverrides": {
    "variableValues": { "firstName": "Jordan" }
  }
}
```

Try the route for a known test caller and an unknown one. Then see what happens if the server times out. A phone number ending hook can attempt a fallback transfer when the assistant request fails, which is useful before any assistant is available to run its own hooks. [Phone number hooks](https://docs.vapi.ai/phone-numbers/phone-number-hooks) · [Liquid variables](./02-assistants.md#liquid-variables)

## Place a controlled outbound call

Suppose Jordan asked for a callback. Start with a phone number that supports outbound calls and a destination you control. The `phoneNumberId` in the request is the ID of the number configured in Vapi. The destination goes in `customer.number` in international format.

```json
{
  "assistantId": "YOUR_ASSISTANT_ID",
  "phoneNumberId": "YOUR_OUTBOUND_PHONE_NUMBER_ID",
  "customer": { "number": "+12025550123" }
}
```

Replace the placeholder phone number before sending this to `POST /call`. Save the returned call ID to follow the result. Try answering and letting a test call go to voicemail so you can hear what your `voicemailDetection` and `voicemailMessage` settings do. A one-off call is enough for this walkthrough. When you need to schedule calls to a list, look at Campaigns after you’ve tested the same call flow with one recipient. [Create Call](https://docs.vapi.ai/api-reference/calls/create) · [Voicemail detection](https://docs.vapi.ai/calls/voicemail-detection) · [Outbound campaigns](https://docs.vapi.ai/outbound-campaigns/overview)

## Check your understanding

<ChapterQuiz :chapter="5" />
