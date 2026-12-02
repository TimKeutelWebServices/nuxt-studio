import { readonly, ref } from 'vue'
import { useStorage } from '@vueuse/core'
import { createSharedComposable } from './createSharedComposable'
import type { StudioConfig, StudioLocation } from '../types'
import { StudioFeature } from '../types/context'

export const useStudioState = createSharedComposable(() => {
  const devMode = ref(false)
  const manifestId = ref<string>('')
  const preferences = useStorage<StudioConfig>('studio-preferences', { syncEditorAndRoute: true, showTechnicalMode: false, editorMode: 'tiptap', debug: false, enableAICompletion: true })
  const location = useStorage<StudioLocation>('studio-active', { active: false, feature: StudioFeature.Content, fsPath: '/' })

  // Editor ⇆ page sync used to open the wrong page for files whose `path` is
  // no URL (TKWS fork, `studio:route:resolve`), so editors switched it off.
  // Now that it lands on the right page, it is switched on once for everyone;
  // turning it off afterwards sticks.
  const SYNC_RESET = 'studio-sync-reset-v2'
  if (typeof localStorage !== 'undefined' && !localStorage.getItem(SYNC_RESET)) {
    preferences.value = { ...preferences.value, syncEditorAndRoute: true }
    localStorage.setItem(SYNC_RESET, '1')
  }

  function setLocation(feature: StudioFeature, fsPath: string) {
    location.value = { active: true, feature, fsPath }
  }

  function unsetActiveLocation() {
    location.value = { ...location.value, active: false }
  }

  function setManifestId(id: string) {
    manifestId.value = id
  }

  function enableDevMode() {
    devMode.value = true
  }

  function updatePreference<K extends keyof StudioConfig>(key: K, value: StudioConfig[K]) {
    preferences.value = { ...preferences.value, [key]: value }
  }

  return {
    devMode: readonly(devMode),
    manifestId: readonly(manifestId),
    preferences: readonly(preferences),
    location: readonly(location),
    enableDevMode,
    setLocation,
    unsetActiveLocation,
    setManifestId,
    updatePreference,
  }
})
