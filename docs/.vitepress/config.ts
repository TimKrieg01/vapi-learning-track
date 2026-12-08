import { defineConfig } from 'vitepress'

const repository = process.env.GITHUB_REPOSITORY?.split('/')
const repositoryName = repository?.[1]
const ownerName = repository?.[0]
const isUserSite = repositoryName?.toLowerCase() === `${ownerName?.toLowerCase()}.github.io`
const base = process.env.GITHUB_ACTIONS === 'true' && repositoryName && !isUserSite
  ? `/${repositoryName}/`
  : '/'

export default defineConfig({
  title: 'Vapi Learning Track',
  description: 'A guided path through Vapi platform concepts and implementation.',
  lang: 'en-US',
  base,
  appearance: 'force-dark',
  head: [['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}brand/vapi-mark.svg` }]],
  cleanUrls: true,
  vite: {
    optimizeDeps: { include: ['mermaid'] },
  },
  markdown: {
    config(md) {
      const defaultFence = md.renderer.rules.fence

      md.renderer.rules.fence = (tokens, index, options, env, self) => {
        const token = tokens[index]

        if (token.info.trim() === 'mermaid') {
          return `<pre class="mermaid">${md.utils.escapeHtml(token.content)}</pre>`
        }

        return defaultFence
          ? defaultFence(tokens, index, options, env, self)
          : self.renderToken(tokens, index, options)
      }
    },
  },
  themeConfig: {
    logo: { src: '/brand/vapi-mark.svg', alt: 'Vapi' },
    nav: [
      { text: 'Getting started', link: '/getting-started' },
      { text: 'API try-out', link: '/try-it-out' },
      { text: 'API settings', link: '/api-settings' },
      { text: 'Vapi Docs', link: 'https://docs.vapi.ai/' },
    ],
    sidebar: [
      {
        text: 'Learning track',
        items: [
          { text: 'Getting started', link: '/getting-started' },
          {
            text: '1. Platform core concepts and ontology',
            link: '/chapters/01-platform-core-concepts',
            items: [
              { text: 'Take a quick Dashboard tour', link: '/chapters/01-platform-core-concepts#take-a-quick-dashboard-tour' },
              { text: 'The platform ontology', link: '/chapters/01-platform-core-concepts#the-platform-ontology' },
              { text: 'What happens during a conversation', link: '/chapters/01-platform-core-concepts#what-happens-during-a-conversation' },
              { text: 'Saved, overridden, or transient configuration', link: '/chapters/01-platform-core-concepts#saved-overridden-or-transient-configuration' },
              { text: 'Pick the next piece to build', link: '/chapters/01-platform-core-concepts#pick-the-next-piece-to-build' },
            ],
          },
          {
            text: '2. Assistants',
            link: '/chapters/02-assistants',
            items: [
              { text: 'How voice assistants hold a conversation', link: '/chapters/02-assistants#how-voice-assistants-hold-a-conversation' },
              { text: 'Overview and ontology', link: '/chapters/02-assistants#assistant-overview-and-ontology' },
              { text: 'Core conversation configuration', link: '/chapters/02-assistants#core-conversation-configuration' },
              { text: 'Create your first assistant', link: '/chapters/02-assistants#create-your-first-assistant' },
              { text: 'Transcription and turn-taking', link: '/chapters/02-assistants#transcription-and-turn-taking' },
              { text: 'Compliance and input safety', link: '/chapters/02-assistants#compliance-and-input-safety' },
              { text: 'Webhook server and live call control', link: '/chapters/02-assistants#webhook-server-and-live-call-control' },
              { text: 'Assistant hooks', link: '/chapters/02-assistants#assistant-hooks' },
              { text: 'Versions and traffic splitting', link: '/chapters/02-assistants#versions-and-traffic-splitting' },
            ],
          },
          {
            text: '3. Tools',
            link: '/chapters/03-tools',
            items: [
              { text: 'Built-in tools', link: '/chapters/03-tools#built-in-tools' },
              { text: 'API Request and Function tools', link: '/chapters/03-tools#api-request-and-function-tools' },
              { text: 'Asynchronous Function tools', link: '/chapters/03-tools#asynchronous-function-tools' },
              { text: 'Client-side tools', link: '/chapters/03-tools#client-side-tools-for-web-applications' },
              { text: 'API Request configuration', link: '/chapters/03-tools#anatomy-of-an-api-request-tool' },
              { text: 'Trust boundaries', link: '/chapters/03-tools#trust-boundaries-for-tool-inputs' },
              { text: 'Tool rejection plan', link: '/chapters/03-tools#tool-rejection-plan' },
              { text: 'Caller identity verification', link: '/chapters/03-tools#design-a-caller-identity-verification-flow' },
              { text: 'Tool messages', link: '/chapters/03-tools#tool-messages' },
              { text: 'Tool versioning', link: '/chapters/03-tools#tool-versioning' },
            ],
          },
          {
            text: '4. Squads and handoffs',
            link: '/chapters/04-squads',
            items: [
              { text: 'Build a squad', link: '/chapters/04-squads#build-a-squad' },
              { text: 'Squad and member overrides', link: '/chapters/04-squads#apply-squad-and-member-overrides' },
              { text: 'Handoff tools', link: '/chapters/04-squads#configure-handoff-tools' },
              { text: 'Handoff context', link: '/chapters/04-squads#choose-what-context-to-pass' },
              { text: 'Silent handoffs', link: '/chapters/04-squads#silent-handoffs' },
              { text: 'Architecture patterns', link: '/chapters/04-squads#squad-architecture-patterns' },
              { text: 'Verification-gated handoffs', link: '/chapters/04-squads#gate-a-handoff-on-verification' },
              { text: 'Evaluation and observability', link: '/chapters/04-squads#evaluate-calls-after-handoffs' },
            ],
          },
          {
            text: '5. Phone numbers and telephony',
            link: '/chapters/05-phone-numbers-and-telephony',
            items: [
              { text: 'Connect a number', link: '/chapters/05-phone-numbers-and-telephony#connect-a-number-to-the-assistant' },
              { text: 'Choose who answers', link: '/chapters/05-phone-numbers-and-telephony#choose-who-answers-when-the-call-arrives' },
              { text: 'Place an outbound call', link: '/chapters/05-phone-numbers-and-telephony#place-a-controlled-outbound-call' },
            ],
          },
          {
            text: '6. Structured outputs, evaluation, and observability',
            link: '/chapters/06-structured-outputs-evaluation-and-observability',
            items: [
              { text: 'Capture an outcome', link: '/chapters/06-structured-outputs-evaluation-and-observability#capture-an-outcome-you-can-report' },
              { text: 'Test the call', link: '/chapters/06-structured-outputs-evaluation-and-observability#test-one-decision-then-test-the-whole-call' },
              { text: 'Watch what happens after launch', link: '/chapters/06-structured-outputs-evaluation-and-observability#watch-what-happens-after-launch' },
              { text: 'Try the whole flow', link: '/chapters/06-structured-outputs-evaluation-and-observability#try-the-whole-flow' },
            ],
          },
        ],
      },
    ],
    outline: [2, 3],
    socialLinks: [],
  },
})
