# Getting started

Imagine Jordan calling **Avenford Insurance**, a fictional insurer, to report a car accident. You’ll follow that call through this learning track. First you’ll build an assistant that can listen and ask what happened. Then you’ll connect it to tools, bring in a specialist when needed, and check how the call went.

To try each step as you go, sign in to Vapi and use the same organization throughout the walkthrough.

## Sign in to Vapi

Open the [Vapi Dashboard](https://dashboard.vapi.ai) and sign up for a free account or sign in. Vapi creates an organization for you when you sign up. If you already have an organization, you can use it for the walkthrough. Use fictional caller details throughout.

When you sign up for a new account, you’ll get **$5 in starter credits**. That should give you plenty of room to try the calls as you build. If you run out of credits or get stuck on setup, reach out to your Vapi contact or [get in touch with Support](https://docs.vapi.ai/support). If you need help choosing a plan or setting up an EU organization, [contact Sales](https://vapi.ai/sales). [Pricing](https://vapi.ai/pricing)

## Connect the learning track

1. In your organization’s Dashboard, open **API Keys** and copy a **private API key**. The private key lets the walkthrough create or update resources. You can leave the public key blank for these exercises. [Vapi API keys](https://docs.vapi.ai/security-and-privacy/api-keys)
2. Check the Dashboard address. Choose **US** for `dashboard.vapi.ai`, which is where a new free organization starts. Choose **EU** for `dashboard.eu.vapi.ai` and use the key from that EU organization. [Vapi regions](https://docs.vapi.ai/security-and-privacy/eu-region)
3. Paste the key and choose the matching region in [API settings](/api-settings), then save. This walkthrough keeps the key in this browser session. When you close the tab and the session ends, enter it again. Keep your production private keys on your server or in your secret manager.
4. Open [API try-out](/try-it-out) and choose **List assistants (GET)**. An empty list is fine for a new organization. If the request fails, check that you copied the private key from the right organization and selected its region.

## Know what Apply does

When you select **Apply**, the learning track sends the configuration to Vapi using the key you saved. For example, when you create the Avenford assistant in Chapter 2, you can open **Assistants** in the Dashboard and find it there. Later Apply steps can update that same assistant. Use a fresh test call to hear a change.

As you work through Chapter 3, you’ll find saved tools under **Tools** and see which ones you’ve attached in the assistant’s configuration. In Chapter 4, you’ll group assistants under **Squads**. Open **Logs → Calls** after a test call to see what happened.

Once the connection works, start [Chapter 1: Platform core concepts and ontology](./chapters/01-platform-core-concepts.md). Take a quick look around the Dashboard before you build Jordan’s first assistant.
