# Chapter 5: Phone numbers and telephony

This chapter will cover phone-number setup and inbound routing. It will explain how an inbound call can reach an assistant or squad, how an `assistant-request` can ask an application server which assistant to use, and how that server can return caller variables for Liquid templates.

When Jordan dials Avenford, the number can use a fixed assistant. If Avenford needs its server to choose the assistant or personalize the first message, it can configure the number to use the `assistant-request` flow. [Inbound server event](https://docs.vapi.ai/server-url/events#assistant-request)

It will also cover outbound calling, provider connections, SIP, and the call setup choices used to connect Vapi to an application or phone network.

For the assistant-side variable flow, see [Chapter 2: Assistants](./02-assistants.md#core-conversation-configuration).

## Check your understanding

<ChapterQuiz :chapter="5" />
