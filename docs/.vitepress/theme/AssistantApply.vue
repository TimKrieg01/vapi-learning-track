<script setup lang="ts">
import { ref } from 'vue'
import { withBase } from 'vitepress'
import { loadApiSettings } from './api-settings'
import { assistantMatchesTarget, buildAssistantPatch, getAssistantMismatches, type AssistantManifest } from './assistant-reconcile'

const props = defineProps<{ config: string; label: string; requiresStarter?: boolean }>()
const storageKey = 'vapiLearningTrackResources'
const running = ref(false)
const progress = ref(0)
const phase = ref('')
const error = ref('')
const needsSettings = ref(false)
const message = ref('')
const match = ref<{ id: string; manifest: AssistantManifest } | null>(null)

function apiBase(region: 'us' | 'eu') {
  return region === 'eu' ? 'https://api.eu.vapi.ai' : 'https://api.vapi.ai'
}

function readMappings(): Record<string, { id: string }> {
  try { return JSON.parse(localStorage.getItem(storageKey) || '{}') } catch { return {} }
}

function storeMapping(manifest: AssistantManifest, id: string, region: string) {
  const mappings = readMappings()
  mappings[`${region}:${manifest.resourceKey}`] = { id }
  localStorage.setItem(storageKey, JSON.stringify(mappings))
}

async function request(base: string, key: string, path: string, init: RequestInit = {}) {
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...init.headers },
  })
  const body = await response.text()
  let data: any = null
  if (body) { try { data = JSON.parse(body) } catch { data = body } }
  if (!response.ok) {
    const detail = typeof data === 'string' ? data : data?.message || data?.error || response.statusText
    throw new Error(`${response.status} ${detail}`)
  }
  return data
}

async function getAssistant(base: string, key: string, id: string) {
  return request(base, key, `/assistant/${encodeURIComponent(id)}`)
}

async function findNamedAssistant(base: string, key: string, name: string) {
  const response = await request(base, key, '/assistant?limit=1000')
  const items = Array.isArray(response) ? response : response?.data
  if (!Array.isArray(items)) throw new Error('The assistant list response was not in the expected format.')
  return items.filter((assistant) => assistant?.name === name)
}

function updateProgress(value: number, label: string) {
  progress.value = value
  phase.value = label
}

function apply() {
  if (running.value) return
  error.value = ''
  message.value = ''
  needsSettings.value = false
  match.value = null
  void run()
}

async function run(confirmedId?: string, manifestOverride?: AssistantManifest, createNew = false) {
  const settings = loadApiSettings()
  if (!settings.privateApiKey.trim()) {
    needsSettings.value = true
    error.value = 'Add a private API key before applying this configuration.'
    return
  }

  running.value = true
  error.value = ''
  message.value = ''
  progress.value = 4
  updateProgress(8, 'Loading configuration')

  try {
    let manifest = manifestOverride
    if (!manifest) {
      const response = await fetch(withBase(props.config))
      if (!response.ok) throw new Error('Could not load this configuration file.')
      manifest = await response.json() as AssistantManifest
    }
    const base = apiBase(settings.region)
    let id = confirmedId || ''
    let existing: Record<string, any> | null = null

    if (!id && !createNew) {
      updateProgress(20, 'Checking the saved assistant')
      const saved = readMappings()[`${settings.region}:${manifest.resourceKey}`]
      if (saved?.id) {
        try { existing = await getAssistant(base, settings.privateApiKey, saved.id); id = saved.id }
        catch (reason) {
          if (!(reason instanceof Error) || !reason.message.startsWith('404 ')) throw reason
        }
      }
    }

    if (!existing && !id && !createNew) {
      updateProgress(35, 'Checking for an assistant with this name')
      const matches = await findNamedAssistant(base, settings.privateApiKey, manifest.name)
      if (matches.length) {
        match.value = { id: matches[0].id, manifest }
        running.value = false
        return
      }
    }

    if (id && !existing) {
      updateProgress(45, 'Reading the assistant before changes')
      existing = await getAssistant(base, settings.privateApiKey, id)
    }

    if (!existing) {
      if (props.requiresStarter && !createNew) {
        throw new Error('Apply the starter assistant first, then try this configuration again.')
      }
      updateProgress(55, 'Creating the assistant')
      const created = await request(base, settings.privateApiKey, '/assistant', { method: 'POST', body: JSON.stringify(manifest.assistant) })
      id = created?.id
      if (!id) throw new Error('Vapi created a response without an assistant ID.')
      storeMapping(manifest, id, settings.region)
    } else {
      storeMapping(manifest, id, settings.region)
      if (!assistantMatchesTarget(existing, manifest.assistant, manifest.managedFields)) {
        const patch = buildAssistantPatch(existing, manifest.assistant, manifest.managedFields)
        updateProgress(58, 'Applying configuration')
        if (Object.keys(patch).length) {
          await request(base, settings.privateApiKey, `/assistant/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) })
        }
      }
    }

    updateProgress(82, 'Verifying the saved configuration')
    const verified = await getAssistant(base, settings.privateApiKey, id)
    const mismatches = getAssistantMismatches(verified, manifest.assistant, manifest.managedFields)
    if (mismatches.length) throw new Error(`Some settings did not match: ${mismatches.join(', ')}.`)
    storeMapping(manifest, id, settings.region)
    updateProgress(100, 'Applied and verified')
    message.value = 'Configuration applied and verified.'
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'The request could not be completed.'
  } finally { running.value = false }
}

function useMatch() {
  if (!match.value) return
  const selected = match.value
  match.value = null
  void run(selected.id, selected.manifest)
}

function createInstead() {
  if (!match.value) return
  const selected = match.value
  match.value = null
  void run(undefined, selected.manifest, true)
}
</script>

<template>
  <div class="assistant-apply" :class="{ 'is-running': running }">
    <button class="apply-button" type="button" :disabled="running" @click="apply">
      <img class="apply-logo" :src="withBase('/brand/vapi-mark.svg')" alt="" width="34" height="34">
      <span class="apply-copy">
        <span class="apply-caption">{{ running ? 'Applying configuration…' : 'Apply configuration' }}</span>
        <span class="apply-title">{{ label }}</span>
      </span>
      <span class="apply-indicator" aria-hidden="true">{{ running ? '' : '→' }}</span>
    </button>
    <div v-if="running" class="apply-progress" role="status" aria-live="polite">
      <span class="apply-phase"><span class="activity-dot" aria-hidden="true"></span>{{ phase }}</span>
      <span class="progress-track" role="progressbar" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100"><i :style="{ width: `${progress}%` }"></i></span>
    </div>
    <p v-if="message" class="apply-message" role="status">{{ message }}</p>
    <p v-if="error" class="apply-message is-error" role="alert">{{ error }}<a v-if="needsSettings" :href="withBase('/api-settings')">Open API settings</a></p>
    <div v-if="match" class="match-notice" role="alert">
      <span>Assistant “{{ match.manifest.name }}” already exists. Reuse it?</span>
      <button type="button" @click="useMatch">Use this assistant</button>
      <button type="button" class="quiet-button" @click="createInstead">Create another</button>
    </div>
  </div>
</template>

<style scoped>
.assistant-apply { margin: .85rem 0 1.15rem; }
.apply-button {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 1.25rem;
  align-items: center;
  gap: .75rem;
  width: 100%;
  padding: .65rem .85rem;
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 8px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-text-1);
  text-align: left;
  cursor: pointer;
  transition: background-color .18s ease, color .18s ease;
}
.apply-button:hover:not(:disabled) { background: var(--vp-c-brand-1); color: var(--vp-button-brand-text); }
.apply-button:hover:not(:disabled) :is(.apply-caption, .apply-indicator) { color: inherit; }
.apply-button:disabled { cursor: wait; }
.apply-logo { border-radius: 6px; }
.apply-copy { display: grid; gap: .15rem; line-height: 1.3; }
.apply-caption { color: var(--vp-c-brand-1); font-size: .75rem; font-weight: 600; }
.apply-title { font-size: .95rem; font-weight: 600; }
.apply-indicator { justify-self: center; color: var(--vp-c-brand-1); font-size: 1.2rem; line-height: 1; }
.is-running .apply-indicator { width: .85rem; height: .85rem; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin .75s linear infinite; }
.apply-progress { display: grid; width: min(100%, 24rem); gap: .4rem; margin-top: .55rem; color: var(--vp-c-text-2); font-size: .75rem; }
.apply-phase { display: flex; align-items: center; gap: .5rem; }
.activity-dot { width: .42rem; height: .42rem; flex: 0 0 .42rem; border-radius: 50%; background: var(--vp-c-brand-1); animation: pulse 1s ease-in-out infinite alternate; }
.progress-track { width: 100%; height: 3px; overflow: hidden; border-radius: 3px; background: var(--vp-c-divider); }
.progress-track i { display: block; height: 100%; background: var(--vp-c-brand-1); transition: width .3s ease; }
.apply-message { margin: .45rem 0 0; color: var(--vp-c-text-2); font-size: .78rem; }
.apply-message a { margin-left: .35rem; }
.is-error { color: #db8080; }
.match-notice { display: flex; max-width: 42rem; flex-wrap: wrap; align-items: center; gap: .45rem; margin-top: .55rem; color: var(--vp-c-text-2); font-size: .78rem; }
.match-notice button { padding: .34rem .56rem; border: 1px solid var(--vp-c-brand-1); border-radius: 6px; background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); font: 600 .74rem 'Geist Variable', sans-serif; cursor: pointer; }
.match-notice .quiet-button { border-color: var(--vp-c-divider); background: transparent; color: var(--vp-c-text-2); }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes pulse { from { opacity: .4; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; } }
</style>
