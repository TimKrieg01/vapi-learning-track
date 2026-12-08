export interface AssistantManifest {
  resourceKey: string
  name: string
  managedFields: string[]
  assistant: Record<string, unknown>
}

const readOnlyFields = new Set([
  'id', 'orgId', 'createdAt', 'updatedAt', 'deletedAt', 'latestVersion', 'modelDeprecations',
])

const defaultValues: Record<string, unknown> = {
  firstMessageMode: 'assistant-speaks-first',
  firstMessageInterruptionsEnabled: false,
  maxDurationSeconds: 600,
  backgroundSound: 'off',
  modelOutputInMessagesEnabled: false,
  'model.temperature': 0.5,
  'model.maxTokens': 250,
  'voice.speed': 1,
  'voice.cachingEnabled': true,
  'transcriber.confidenceThreshold': 0.4,
  'transcriber.feedbackFilterEnabled': true,
  'transcriber.eotThreshold': 0.7,
  'transcriber.eotTimeoutMs': 5000,
  'transcriber.endpointing': 10,
  'transcriber.numerals': false,
  'transcriber.profanityFilter': false,
  'analysisPlan.minMessagesThreshold': 2,
  'analysisPlan.summaryPlan.timeoutSeconds': 5,
  'analysisPlan.successEvaluationPlan.timeoutSeconds': 5,
  'analysisPlan.successEvaluationPlan.rubric': 'PassFail',
  'analysisPlan.structuredDataPlan.timeoutSeconds': 5,
}

const emptyEquivalentArrays = new Set([
  'model.tools', 'model.toolIds', 'model.toolRefs', 'hooks', 'transportConfigurations',
  'credentials', 'credentialIds', 'endCallPhrases',
  'analysisPlan.outcomeIds', 'analysisPlan.structuredDataMultiPlan',
])

function normalize(value: unknown, path = ''): unknown {
  if (Array.isArray(value)) {
    if (value.length === 0 && emptyEquivalentArrays.has(path)) return undefined
    return value.map((item, index) => normalize(item, `${path}.${index}`))
  }
  if (value === null) return undefined
  if (path === 'voice.version' && (value === 1 || value === 2)) return String(value)
  if (typeof value !== 'object') {
    if (Object.hasOwn(defaultValues, path) && defaultValues[path] === value) return undefined
    return value
  }

  const result: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value).sort(([left], [right]) => left.localeCompare(right))) {
    if (!path && readOnlyFields.has(key)) continue
    const childPath = path ? `${path}.${key}` : key
    const normalized = normalize(child, childPath)
    if (normalized !== undefined) result[key] = normalized
  }
  return path === 'analysisPlan' && Object.keys(result).length === 0 ? undefined : result
}

function same(left: unknown, right: unknown, path: string): boolean {
  return JSON.stringify(normalize(left, path)) === JSON.stringify(normalize(right, path))
}

function clearValue(value: unknown): unknown {
  return Array.isArray(value) ? [] : null
}

function diff(current: unknown, target: unknown, path: string): unknown {
  if (same(current, target, path)) return undefined
  // A partial startSpeakingPlan can drop the endpointing provider from the saved plan.
  if (path === 'startSpeakingPlan') return target ?? clearValue(current)
  if (Array.isArray(target) || Array.isArray(current)) return target ?? clearValue(current)
  if (target && typeof target === 'object' && current && typeof current === 'object') {
    const result: Record<string, unknown> = {}
    const left = current as Record<string, unknown>
    const right = target as Record<string, unknown>
    for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
      const next = diff(left[key], right[key], `${path}.${key}`)
      if (next !== undefined) result[key] = next
    }
    return Object.keys(result).length ? result : undefined
  }
  return target ?? clearValue(current)
}

export function buildAssistantPatch(
  current: Record<string, unknown>,
  target: Record<string, unknown>,
  managedFields: string[],
): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  for (const field of managedFields) {
    const next = diff(current[field], target[field], field)
    if (next !== undefined) patch[field] = next
  }
  return patch
}

export function assistantMatchesTarget(
  current: Record<string, unknown>,
  target: Record<string, unknown>,
  managedFields: string[],
): boolean {
  return managedFields.every((field) => same(current[field], target[field], field))
}

export function getAssistantMismatches(
  current: Record<string, unknown>,
  target: Record<string, unknown>,
  managedFields: string[],
): string[] {
  const paths: string[] = []
  function collect(left: unknown, right: unknown, path: string) {
    if (same(left, right, path)) return
    const saved = normalize(left, path)
    const desired = normalize(right, path)
    if (saved && desired && typeof saved === 'object' && typeof desired === 'object'
      && !Array.isArray(saved) && !Array.isArray(desired)) {
      const currentFields = saved as Record<string, unknown>
      const targetFields = desired as Record<string, unknown>
      for (const key of new Set([...Object.keys(currentFields), ...Object.keys(targetFields)])) {
        collect(currentFields[key], targetFields[key], `${path}.${key}`)
      }
    } else {
      paths.push(path)
    }
  }
  for (const field of managedFields) collect(current[field], target[field], field)
  return paths
}
