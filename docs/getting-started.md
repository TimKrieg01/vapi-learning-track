# Getting started

Before we follow Jordan’s call, set up a Vapi organization where you can try things out. You’ll use the same organization throughout the walkthrough, from your first assistant to tools, handoffs, and call review.

## Set up a demo organization

Open the [Vapi Dashboard](https://dashboard.vapi.ai) and create a free account or sign in. Use a demo organization for the walkthrough. To create one, open **Organizations → New organization**. Give it a name such as **Avenford Demo**, then select it from the organization switcher before continuing. Use fictional caller details throughout. [Manage organizations](https://docs.vapi.ai/billing/manage-organizations-and-capacity)

Vapi currently lists **$5 in starter credits** for new accounts. That gives you room to make short test calls as you build. If you run out of credits or can’t access something you need for the walkthrough, reach out to your Vapi contact or [Vapi Support](https://docs.vapi.ai/support). If you need help choosing a plan or setting up an EU organization, [contact Vapi Sales](https://vapi.ai/sales). [Vapi pricing](https://vapi.ai/pricing)

## Connect the learning track

1. In your demo organization’s Dashboard, open **API Keys** and copy a **private API key**. The private key lets the walkthrough create or update resources. You can leave the public key blank for these exercises. [Vapi API keys](https://docs.vapi.ai/security-and-privacy/api-keys)
2. Check the Dashboard address. Choose **US** for `dashboard.vapi.ai`, which is where a new free organization starts. Choose **EU** for `dashboard.eu.vapi.ai` and use the key from that EU organization. [Vapi regions](https://docs.vapi.ai/security-and-privacy/eu-region)
3. Paste the key and choose the matching region in [API settings](/api-settings), then save. This walkthrough keeps the key in this browser session. When you close the tab and the session ends, enter it again. Keep your production private keys on your server or in your secret manager.
4. Open [API try-out](/try-it-out) and choose **List assistants (GET)**. An empty list is fine for a new organization. If the request fails, check that you copied the private key from the right organization and selected its region.

## Know what Apply does

When you select **Apply**, the learning track sends the configuration to Vapi using the key you saved. For example, when you create the Avenford assistant in Chapter 2, you can open **Assistants** in the Dashboard and find it there. Later Apply steps can update that same assistant. Use a fresh test call to hear a change.

As you work through Chapter 3, you’ll find saved tools under **Tools** and see which ones you’ve attached in the assistant’s configuration. In Chapter 4, you’ll group assistants under **Squads**. Open **Logs → Calls** after a test call to see what happened.

Once the connection works, start [Chapter 1: Platform core concepts and ontology](./chapters/01-platform-core-concepts.md). Take a quick look around the Dashboard before you build Jordan’s first assistant.
