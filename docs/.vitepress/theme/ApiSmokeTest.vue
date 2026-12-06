<script setup lang="ts">
import { ref } from 'vue'
import { withBase } from 'vitepress'
import { loadApiSettings } from './api-settings'

const busy = ref<'list' | 'create' | null>(null)
const status = ref('No request sent yet.')
const output = ref('')
const needsSettings = ref(false)

async function request(path: string, method: 'GET' | 'POST', body: unknown, apiKey: string, region: 'us' | 'eu') {
  const baseUrl = region === 'eu' ? 'https://api.eu.vapi.ai' : 'https://api.vapi.ai'
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })

  const text = await response.text()
  let data: unknown = text

  try {
    data = text ? JSON.parse(text) : null
  } catch {
    // Keep non-JSON API responses readable.
  }

  output.value = JSON.stringify(data, null, 2)
  status.value = `${method} ${path} · ${response.status} ${response.statusText}`

  if (!response.ok) {
    throw new Error(`Request failed with ${response.status} ${response.statusText}`)
  }
}

async function run(action: 'list' | 'create') {
  const settings = loadApiSettings()
  const apiKey = settings.privateApiKey.trim()

  if (!apiKey) {
    needsSettings.value = true
    status.value = 'A private API key is needed for this request.'
    output.value = ''
    return
  }

  needsSettings.value = false
  busy.value = action
  output.value = ''

  try {
    if (action === 'list') {
      await request('/assistant', 'GET', undefined, apiKey, settings.region)
    } else {
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[T:-]/g, '')
      await request('/assistant', 'POST', { name: `Learning Track Test ${timestamp}` }, apiKey, settings.region)
    }
  } catch (error) {
    if (!(error instanceof Error && error.message.startsWith('Request failed'))) {
      status.value = error instanceof Error ? error.message : 'Request failed.'
    }
  } finally {
    busy.value = null
  }
}

</script>

<template>
  <section class="api-smoke-test" aria-labelledby="api-test-title">
    <h2 id="api-test-title">Try Vapi API requests</h2>

    <div class="actions">
      <button :disabled="!!busy" @click="run('list')">
        {{ busy === 'list' ? 'Loading…' : 'List assistants (GET)' }}
      </button>
      <button class="secondary" :disabled="!!busy" @click="run('create')">
        {{ busy === 'create' ? 'Creating…' : 'Create test assistant (POST)' }}
      </button>
    </div>

    <p class="note">
      The POST creates a real assistant named <code>Learning Track Test …</code> in the selected organization.
      Creating another makes another assistant. Remove test assistants from the Vapi dashboard when you are done.
    </p>

    <div class="result" aria-live="polite">
      <p class="status">{{ status }}</p>
      <p v-if="needsSettings" class="settings-warning" role="alert">
        <a :href="withBase('/api-settings')">Open API settings</a>, save a private API key, then return here to continue.
      </p>
      <pre v-if="output"><code>{{ output }}</code></pre>
    </div>
  </section>
</template>

<style scoped>
.api-smoke-test {
  margin: 2rem 0;
  padding: 1.5rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}

.api-smoke-test h2 {
  margin: 0 0 1.25rem;
  font-size: 1.2rem;
}

.field {
  display: grid;
  gap: 0.45rem;
  margin: 1rem 0;
  color: var(--vp-c-text-1);
  font-weight: 600;
}

.field input,
.field select {
  width: 100%;
  min-height: 2.8rem;
  padding: 0.65rem 0.75rem;
  color: var(--vp-c-text-1);
  border: 1px solid var(--vp-c-border);
  border-radius: 6px;
  background: var(--vp-c-bg);
  font: inherit;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
  margin-top: 1.25rem;
}

.actions button {
  min-height: 2.5rem;
  padding: 0.55rem 0.85rem;
  color: var(--vp-button-brand-text);
  border: 1px solid transparent;
  border-radius: 6px;
  background: var(--vp-button-brand-bg);
  font: inherit;
  font-weight: 650;
  cursor: pointer;
}

.actions button.secondary {
  color: var(--vp-c-text-1);
  border-color: var(--vp-c-border);
  background: var(--vp-c-bg);
}

.actions button.text-button {
  color: var(--vp-c-text-2);
  background: transparent;
}

.actions button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.note {
  margin: 1rem 0;
  color: var(--vp-c-text-2);
  font-size: 0.9rem;
}

.result {
  margin-top: 1.25rem;
}

.status {
  margin: 0 0 0.5rem;
  color: var(--vp-c-text-2);
  font-family: var(--vp-font-family-mono);
  font-size: 0.85rem;
}

.settings-warning {
  margin: 0.5rem 0;
  color: var(--vp-c-text-1);
}

.settings-warning a {
  color: var(--vp-c-brand-1);
  font-weight: 650;
}

.result pre {
  max-height: 28rem;
  overflow: auto;
  margin: 0;
}
</style>
