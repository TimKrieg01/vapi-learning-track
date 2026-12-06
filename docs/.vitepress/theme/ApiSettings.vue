<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import {
  clearApiSettings,
  emptyApiSettings,
  loadApiSettings,
  saveApiSettings,
} from './api-settings'

const settings = reactive(emptyApiSettings())
const status = ref('Settings have not been saved in this tab yet.')

onMounted(() => Object.assign(settings, loadApiSettings()))

function save() {
  saveApiSettings(settings)
  status.value = 'Settings saved for this browser tab.'
}

function clear() {
  clearApiSettings()
  Object.assign(settings, emptyApiSettings())
  status.value = 'Saved settings cleared.'
}
</script>

<template>
  <section class="api-settings" aria-labelledby="api-settings-title">
    <h2 id="api-settings-title">Connection settings</h2>

    <label class="field">
      <span>Private API key <small>Required for resource API requests</small></span>
      <input
        v-model="settings.privateApiKey"
        type="password"
        autocomplete="off"
        spellcheck="false"
        placeholder="Paste a private API key"
      />
    </label>

    <label class="field">
      <span>Public API key <small>Optional; intended for browser voice calls</small></span>
      <input
        v-model="settings.publicApiKey"
        type="password"
        autocomplete="off"
        spellcheck="false"
        placeholder="Paste a public API key"
      />
    </label>

    <label class="field">
      <span>Organization region</span>
      <select v-model="settings.region">
        <option value="us">United States · api.vapi.ai</option>
        <option value="eu">European Union · api.eu.vapi.ai</option>
      </select>
    </label>

    <div class="actions">
      <button @click="save">Save settings</button>
      <button class="secondary" @click="clear">Clear settings</button>
    </div>

    <p class="status" role="status">{{ status }}</p>
    <p class="note">
      Settings are saved in this tab's <code>sessionStorage</code>. They survive navigation and reloads in this tab,
      but are normally cleared when the tab is closed. They are not sent to this site's host. The private key remains
      available to scripts running on this page while saved.
    </p>
  </section>
</template>

<style scoped>
.api-settings {
  margin: 2rem 0;
  padding: 1.5rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}

.api-settings h2 {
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

.field small {
  margin-left: 0.35rem;
  color: var(--vp-c-text-2);
  font-weight: 400;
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

.status {
  margin: 1rem 0 0;
  color: var(--vp-c-brand-1);
  font-family: var(--vp-font-family-mono);
  font-size: 0.85rem;
}

.note {
  margin: 0.75rem 0 0;
  color: var(--vp-c-text-2);
  font-size: 0.9rem;
}
</style>
