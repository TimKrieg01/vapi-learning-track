<script setup lang="ts">
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import { loadApiSettings } from './api-settings'
import {
  assistantMatchesTarget,
  buildAssistantPatch,
  getAssistantMismatches,
  type AssistantManifest,
} from './assistant-reconcile'

const steps = [
  { title: 'Create the baseline assistant', path: '/resources/assistants/learning-track-simple.json' },
  { title: 'Switch to Deepgram Flux', path: '/resources/assistants/learning-track-deepgram-flux.json' },
]
const storageKey = 'vapiLearningTrackResources'
const stepIndex = ref<number | null>(null)
const progress = ref(0)
const phase = ref('Ready when you are')
const running = ref(false)
const message = ref('')
const error = ref('')
const confirmMatch = ref<{ id: string; name: string; manifest: AssistantManifest; index: number } | null>(null)
const finished = ref(false)
const progressLabel = computed(() => stepIndex.value === null ? 'Ready' : `${Math.round(progress.value)}%`)

function apiBase(region: 'us' | 'eu') {
  return region === 'eu' ? 'https://api.eu.vapi.ai' : 'https://api.vapi.ai'
}

function readMappings(): Record<string, { id: string; name: string; region: string }> {
  try { return JSON.parse(localStorage.getItem(storageKey) || '{}') } catch { return {} }
}

function storeMapping(manifest: AssistantManifest, id: string, region: string) {
  const mappings = readMappings()
  mappings[`${region}:${manifest.resourceKey}`] = { id, name: manifest.name, region }
  localStorage.setItem(storageKey, JSON.stringify(mappings))
}

async function request(base: string, key: string, path: string, init: RequestInit = {}) {
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...init.headers },
  })
  const body = await response.text()
  let data: any = null
  if (body) {
    try { data = JSON.parse(body) } catch { data = body }
  }
  if (!response.ok) {
    const detail = typeof data === 'string' ? data : data?.message || data?.error || response.statusText
    throw new Error(`${response.status} ${detail}`)
  }
  return data
}

function setProgress(value: number, label: string) {
  progress.value = value
  phase.value = label
}

async function loadAssistant(base: string, key: string, id: string) {
  return request(base, key, `/assistant/${encodeURIComponent(id)}`)
}

async function listNameMatches(base: string, key: string, name: string) {
  const response = await request(base, key, '/assistant?limit=1000')
  const assistants = Array.isArray(response) ? response : response?.data
  if (!Array.isArray(assistants)) throw new Error('The assistant list response was not in the expected format.')
  return assistants.filter((assistant) => assistant?.name === name)
}

function begin(index: number) {
  if (running.value) return
  error.value = ''
  message.value = ''
  finished.value = false
  confirmMatch.value = null
  void run(index)
}

async function run(index: number, confirmed?: { id: string; manifest: AssistantManifest }) {
  const settings = loadApiSettings()
  if (!settings.privateApiKey.trim()) {
    error.value = 'Add your private API key in API settings before applying an assistant.'
    return
  }
  running.value = true
  stepIndex.value = index
  progress.value = 4
  phase.value = 'Loading the target configuration'
  try {
    const manifestResponse = await fetch(withBase(steps[index]!.path))
    if (!manifestResponse.ok) throw new Error('Could not load this walkthrough configuration.')
    const manifest = await manifestResponse.json() as AssistantManifest
    const base = apiBase(settings.region)
    let existing: Record<string, any> | null = null
    let id = confirmed?.id || ''

    setProgress(14, 'Checking the saved assistant ID')
    const saved = readMappings()[`${settings.region}:${manifest.resourceKey}`]
    if (!id && saved?.id) {
      try {
        existing = await loadAssistant(base, settings.privateApiKey, saved.id)
        id = saved.id
      } catch (reason) {
        if (!(reason instanceof Error) || !reason.message.startsWith('404 ')) throw reason
      }
    }

    if (!existing && !id && !confirmed) {
      setProgress(28, 'Looking for an exact name match')
      const matches = await listNameMatches(base, settings.privateApiKey, manifest.name)
      if (matches.length) {
        confirmMatch.value = { id: matches[0].id, name: manifest.name, manifest, index }
        running.value = false
        return
      }
    }

    if (id && !existing) {
      setProgress(38, 'Reading the assistant before changes')
      existing = await loadAssistant(base, settings.privateApiKey, id)
    }

    if (!existing) {
      if (index > 0) throw new Error('No walkthrough assistant was found. Apply the baseline assistant first.')
      setProgress(48, 'Creating the baseline assistant')
      const created = await request(base, settings.privateApiKey, '/assistant', {
        method: 'POST', body: JSON.stringify(manifest.assistant),
      })
      id = created?.id
      if (!id) throw new Error('Vapi created a response without an assistant ID.')
      storeMapping(manifest, id, settings.region)
    } else {
      if (!id) throw new Error('The selected assistant did not include an ID.')
      storeMapping(manifest, id, settings.region)
      if (!assistantMatchesTarget(existing, manifest.assistant, manifest.managedFields)) {
        const patch = buildAssistantPatch(existing, manifest.assistant, manifest.managedFields)
        setProgress(54, `Applying ${Object.keys(patch).length} configuration updates`)
        if (Object.keys(patch).length) {
          await request(base, settings.privateApiKey, `/assistant/${encodeURIComponent(id)}`, {
            method: 'PATCH', body: JSON.stringify(patch),
          })
        }
      }
    }

    setProgress(78, 'Reading the assistant to verify the result')
    const verified = await loadAssistant(base, settings.privateApiKey, id)
    const mismatches = getAssistantMismatches(verified, manifest.assistant, manifest.managedFields)
    if (mismatches.length) {
      throw new Error(`Vapi did not accept the complete target state. These managed fields still differ: ${mismatches.join(', ')}. The walkthrough has not marked this step complete.`)
    }
    storeMapping(manifest, id, settings.region)
    setProgress(100, 'Configuration verified')
    message.value = `${manifest.name} now matches this step. Assistant ID: ${id}`
    finished.value = true
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'The request could not be completed.'
  } finally {
    running.value = false
  }
}

function acceptMatch() {
  if (!confirmMatch.value) return
  const match = confirmMatch.value
  confirmMatch.value = null
  void run(match.index, { id: match.id, manifest: match.manifest })
}

function createSeparate() {
  if (!confirmMatch.value) return
  const match = confirmMatch.value
  confirmMatch.value = null
  void createSeparateAssistant(match.index, match.manifest)
}

async function createSeparateAssistant(index: number, manifest: AssistantManifest) {
  const settings = loadApiSettings()
  running.value = true
  stepIndex.value = index
  try {
    const base = apiBase(settings.region)
    setProgress(48, 'Creating a separate assistant for this step')
    const created = await request(base, settings.privateApiKey, '/assistant', { method: 'POST', body: JSON.stringify(manifest.assistant) })
    if (!created?.id) throw new Error('Vapi created a response without an assistant ID.')
    storeMapping(manifest, created.id, settings.region)
    setProgress(78, 'Reading the assistant to verify the result')
    const verified = await loadAssistant(base, settings.privateApiKey, created.id)
    const mismatches = getAssistantMismatches(verified, manifest.assistant, manifest.managedFields)
    if (mismatches.length) throw new Error(`The created assistant differs in: ${mismatches.join(', ')}.`)
    setProgress(100, 'Configuration verified')
    message.value = `${manifest.name} created and verified for this step. Assistant ID: ${created.id}`
    finished.value = true
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'The request could not be completed.'
  } finally { running.value = false }
}
</script>

<template>
  <section class="assistant-walkthrough" aria-labelledby="assistant-walkthrough-title">
    <header class="walkthrough-heading">
      <div>
        <p class="walkthrough-eyebrow">Try it on your Vapi organization</p>
        <h3 id="assistant-walkthrough-title">Build the assistant, one layer at a time</h3>
        <p>Each step reconciles the managed assistant configuration to the resource file, including clearing extra tools and settings.</p>
      </div>
      <div class="walkthrough-orbit" :class="{ 'is-running': running, 'is-done': finished }" :aria-label="phase" role="img">
        <svg viewBox="0 0 84 84" aria-hidden="true">
          <circle class="orbit-track" cx="42" cy="42" r="34" />
          <circle class="orbit-progress" cx="42" cy="42" r="34" :style="{ strokeDashoffset: `${213.63 * (1 - progress / 100)}` }" />
        </svg>
        <span>{{ progressLabel }}</span>
      </div>
    </header>

    <ol class="walkthrough-steps">
      <li v-for="(step, index) in steps" :key="step.path" :class="{ active: stepIndex === index, complete: finished && stepIndex === index }">
        <span class="step-number">{{ finished && stepIndex === index ? '✓' : `0${index + 1}` }}</span>
        <div><strong>{{ step.title }}</strong><small>{{ index === 0 ? 'Prompt, model, voice, Azure speech recognition' : 'Flux native end-of-turn detection' }}</small></div>
        <button class="walkthrough-apply" type="button" :disabled="running" @click="begin(index)">{{ running && stepIndex === index ? 'Applying…' : 'Apply' }}</button>
      </li>
    </ol>

    <div v-if="running" class="walkthrough-running" role="status" aria-live="polite">
      <span class="activity-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
      <div><strong>{{ phase }}</strong><small>Requests are running directly from your browser to Vapi.</small></div>
      <div class="mini-progress"><span :style="{ width: `${progress}%` }"></span></div>
    </div>

    <div v-if="confirmMatch" class="walkthrough-notice confirm" role="alert">
      <strong>An assistant with this exact name already exists.</strong>
      <span>{{ confirmMatch.name }} · {{ confirmMatch.id }}</span>
      <p>Use and overwrite this assistant, or create a separate assistant from the baseline step?</p>
      <div class="notice-actions"><button type="button" @click="acceptMatch">Use and overwrite</button><button type="button" class="secondary" @click="createSeparate">Create a new one</button></div>
    </div>
    <div v-if="error" class="walkthrough-notice is-error" role="alert">{{ error }} <a :href="withBase('/api-settings')">Open API settings</a></div>
    <div v-if="message" class="walkthrough-notice is-success" role="status">{{ message }}</div>
    <p class="walkthrough-footnote">Credentials come from API settings and remain in this browser session. The assistant ID is saved in this browser for later steps. Review the target resource files before applying; managed fields are replaced to match them.</p>
  </section>
</template>

<style scoped>
.assistant-walkthrough { margin: 1.5rem 0 2.25rem; padding: 1.35rem; border: 1px solid var(--vp-c-divider); border-radius: 16px; background: linear-gradient(145deg, var(--vp-c-bg-soft), var(--vp-c-bg)); color: var(--vp-c-text-1); }
.walkthrough-heading { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.walkthrough-eyebrow { margin: 0 0 .35rem; color: var(--vp-c-brand-1); font: 600 .72rem/1.3 'Geist Mono', monospace; letter-spacing: .06em; text-transform: uppercase; }
.walkthrough-heading h3 { margin: 0; font-size: 1.12rem; }
.walkthrough-heading p:last-child { margin: .45rem 0 0; font-size: .88rem; color: var(--vp-c-text-2); }
.walkthrough-orbit { position: relative; display: grid; width: 76px; height: 76px; flex: 0 0 76px; place-items: center; color: var(--vp-c-brand-1); font: 600 .78rem 'Geist Mono', monospace; }
.walkthrough-orbit svg { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-90deg); }
.walkthrough-orbit circle { fill: none; stroke-width: 5; }
.orbit-track { stroke: var(--vp-c-divider); }
.orbit-progress { stroke: var(--vp-c-brand-1); stroke-linecap: round; stroke-dasharray: 213.63; transition: stroke-dashoffset .45s ease; }
.is-running .orbit-progress { animation: orbit-pulse 1.1s ease-in-out infinite alternate; }
.is-done .orbit-progress { stroke: #3dd9aa; }
.walkthrough-steps { display: grid; gap: .55rem; margin: 1.25rem 0; padding: 0; list-style: none; }
.walkthrough-steps li { display: grid; grid-template-columns: 2rem 1fr auto; align-items: center; gap: .8rem; padding: .7rem .75rem; border: 1px solid var(--vp-c-divider); border-radius: 11px; background: var(--vp-c-bg); transition: border-color .2s ease, background-color .2s ease; }
.walkthrough-steps li.active { border-color: var(--vp-c-brand-1); background: var(--vp-c-brand-soft); }
.walkthrough-steps li.complete { border-color: #3dd9aa; }
.step-number { display: grid; width: 1.8rem; height: 1.8rem; place-items: center; border-radius: 50%; background: var(--vp-c-bg-soft); color: var(--vp-c-brand-1); font: 600 .7rem 'Geist Mono', monospace; }
.walkthrough-steps strong, .walkthrough-steps small { display: block; }
.walkthrough-steps strong { font-size: .88rem; }
.walkthrough-steps small { margin-top: .18rem; color: var(--vp-c-text-2); font-size: .76rem; }
.walkthrough-apply, .notice-actions button { padding: .42rem .75rem; border: 1px solid var(--vp-c-brand-1); border-radius: 7px; background: var(--vp-c-brand-1); color: #04221f; font: 600 .78rem 'Geist Variable', sans-serif; cursor: pointer; }
.walkthrough-apply:disabled { opacity: .55; cursor: wait; }
.walkthrough-running { display: grid; grid-template-columns: 2.2rem 1fr; align-items: center; gap: .35rem .7rem; padding: .8rem; border-radius: 10px; background: var(--vp-c-bg-alt); }
.walkthrough-running strong, .walkthrough-running small { display: block; }
.walkthrough-running strong { font-size: .84rem; }
.walkthrough-running small { margin-top: .16rem; color: var(--vp-c-text-2); font-size: .74rem; }
.activity-bars { display: flex; height: 1.6rem; align-items: center; gap: 3px; }
.activity-bars i { width: 3px; height: 35%; border-radius: 3px; background: var(--vp-c-brand-1); animation: activity-wave .65s ease-in-out infinite alternate; }
.activity-bars i:nth-child(2) { animation-delay: .12s; }.activity-bars i:nth-child(3) { animation-delay: .24s; }.activity-bars i:nth-child(4) { animation-delay: .36s; }.activity-bars i:nth-child(5) { animation-delay: .48s; }
.mini-progress { grid-column: 1 / -1; height: 3px; overflow: hidden; border-radius: 3px; background: var(--vp-c-divider); }
.mini-progress span { display: block; height: 100%; background: var(--vp-c-brand-1); transition: width .45s ease; }
.walkthrough-notice { margin-top: .8rem; padding: .8rem; border: 1px solid var(--vp-c-divider); border-radius: 10px; font-size: .84rem; }
.walkthrough-notice p { margin: .55rem 0; }
.walkthrough-notice a { margin-left: .35rem; }
.is-error { border-color: #d97171; }.is-success { border-color: #3dd9aa; }.confirm > * { display: block; }.confirm strong { color: var(--vp-c-brand-1); }.confirm span { margin-top: .25rem; color: var(--vp-c-text-2); font: .72rem 'Geist Mono', monospace; overflow-wrap: anywhere; }
.notice-actions { display: flex; flex-wrap: wrap; gap: .45rem; }.notice-actions .secondary { border-color: var(--vp-c-divider); background: var(--vp-c-bg); color: var(--vp-c-text-1); }
.walkthrough-footnote { margin: .9rem 0 0; color: var(--vp-c-text-2); font-size: .72rem; line-height: 1.5; }
@keyframes activity-wave { from { height: 25%; opacity: .55; } to { height: 100%; opacity: 1; } }
@keyframes orbit-pulse { from { opacity: .55; } to { opacity: 1; } }
@media (max-width: 560px) { .assistant-walkthrough { padding: 1rem; }.walkthrough-orbit { width: 60px; height: 60px; flex-basis: 60px; }.walkthrough-steps li { gap: .55rem; padding: .6rem; }.walkthrough-steps strong { font-size: .8rem; } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; scroll-behavior: auto !important; transition-duration: .01ms !important; } }
</style>
