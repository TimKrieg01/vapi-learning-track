export interface ApiSettings {
  privateApiKey: string
  publicApiKey: string
  region: 'us' | 'eu'
}

const storageKey = 'vapiLearningTrackSettings'

export function emptyApiSettings(): ApiSettings {
  return { privateApiKey: '', publicApiKey: '', region: 'us' }
}

export function loadApiSettings(): ApiSettings {
  if (typeof window === 'undefined') return emptyApiSettings()

  const saved = window.sessionStorage.getItem(storageKey)
  if (!saved) return emptyApiSettings()

  try {
    return { ...emptyApiSettings(), ...JSON.parse(saved) } as ApiSettings
  } catch {
    return emptyApiSettings()
  }
}

export function saveApiSettings(settings: ApiSettings) {
  window.sessionStorage.setItem(storageKey, JSON.stringify(settings))
}

export function clearApiSettings() {
  window.sessionStorage.removeItem(storageKey)
}
