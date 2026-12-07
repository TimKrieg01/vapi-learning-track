# Chapter 5: Phone numbers and telephony

Jordan has a number to dial. Now you need to decide what answers. This chapter will walk through setting up a phone number and sending inbound calls to an assistant or squad.

Start with a fixed assistant if every call should go to the same place. If Avenford needs to choose who answers or greet Jordan by name, the number can use `assistant-request` to ask your server for the configuration and any caller variables. [Inbound server event](https://docs.vapi.ai/server-url/events#assistant-request)

Once you see how a caller reaches Vapi, we’ll look at the other direction too. The walkthrough will cover outbound calls, provider connections, SIP, and the settings that connect Vapi to your application or phone network.

If you want to try a personalized greeting in the meantime, see [Chapter 2: Assistants](./02-assistants.md#liquid-variables).

## Check your understanding

<ChapterQuiz :chapter="5" />
