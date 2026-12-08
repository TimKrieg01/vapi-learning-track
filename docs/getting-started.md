# Getting started

Throughout this learning track, you’ll follow Jordan, a customer of **Avenford Insurance**, a fictional insurer. Jordan is calling to report a car accident. You’ll start with an assistant that can listen and ask what happened, then give it new ways to help as the call unfolds. By the end, you’ll have connected the assistant to tools, routed the call to a specialist, and checked how the call went.

To try each step as you go, sign in to Vapi and use the same organization throughout the walkthrough.

## Sign in to Vapi

Open the [Vapi Dashboard](https://dashboard.vapi.ai) and sign up for a free account or sign in. Vapi creates an organization for you when you sign up. If you already have an organization, you can use it for the walkthrough. Use fictional caller details throughout.

When you sign up for a new account, you’ll get **$5 in starter credits**. That should give you plenty of room to try the calls as you build. If you run out of credits or get stuck on setup, reach out to your Vapi contact or [get in touch with Support](https://docs.vapi.ai/support). If you need help choosing a plan or setting up an EU organization, [contact Sales](https://vapi.ai/sales). [Pricing](https://vapi.ai/pricing)

## Connect the learning track

1. In your organization’s Dashboard, open **API Keys** and copy a **private API key**. The private key lets the walkthrough create or update resources. You can leave the public key blank for these exercises. [Vapi API keys](https://docs.vapi.ai/security-and-privacy/api-keys)
2. Check the Dashboard address. Choose **US** for `dashboard.vapi.ai`, which is where a new free organization starts. Choose **EU** for `dashboard.eu.vapi.ai` and use the key from that EU organization. [Vapi regions](https://docs.vapi.ai/security-and-privacy/eu-region)
3. Paste the key and choose the matching region in [API settings](/api-settings), then save. This walkthrough keeps the key in this browser session. When you close the tab and the session ends, enter it again. Keep your production private keys on your server or in your secret manager.
4. Open [API try-out](/try-it-out) and choose **List assistants (GET)**. An empty list is fine for a new organization. If the request fails, check that you copied the private key from the right organization and selected its region.

## Try your first Apply button

As you work through the chapters, you’ll see buttons labeled **Apply configuration**. Each button has a set of settings for that exercise. Select it to send those settings to Vapi using the private key and region you saved in [API settings](/api-settings). The organization that owns the key is where Vapi creates or updates the resource.

Try it with a practice assistant. It listens to what you say, uses a model to write a short reply, and speaks that reply back. You’ll build the Avenford assistant separately in Chapter 2.

<AssistantApply config="/resources/assistants/learning-track-apply-practice.json" label="Learning Track Apply Practice" />

1. Select the button and wait for **Configuration applied and verified**.
2. Open **Assistants** in the [US Dashboard](https://dashboard.vapi.ai) or [EU Dashboard](https://dashboard.eu.vapi.ai) and find **Learning Track Apply Practice** in the same organization. Open it to see the settings the button applied. If you want to hear it work, choose **Talk** and say hello.
3. When you’re done, delete **Learning Track Apply Practice** from **Assistants**, then come back here.

Ready to follow Jordan’s call? Start [Chapter 1: Platform core concepts and ontology](./chapters/01-platform-core-concepts.md) for a quick look around the Dashboard before you build the Avenford assistant.
