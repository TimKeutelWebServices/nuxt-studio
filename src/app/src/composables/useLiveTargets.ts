import { computed, ref } from 'vue'
import { ofetch } from 'ofetch'
import { createSharedComposable } from './createSharedComposable'
import { useStudio } from './useStudio'

function hostname(url?: string): string {
  if (!url) return ''
  try {
    return new URL(url).host
  }
  catch {
    return url
  }
}

/**
 * `database` provider (TKWS fork, live content): where a save can go and what
 * is waiting in the preview. Saving writes to the preview environment
 * (`repository.branch`); publishing copies it on to the live site
 * (`repository.liveBranch`). `previewUrl`/`liveUrl` name the two hosts so the
 * editor always sees which one a button targets.
 */
export const useLiveTargets = createSharedComposable(() => {
  const { host } = useStudio()
  const repository = host.repository
  const isDatabase = repository.provider === 'database'
  const previewBranch = repository.branch || 'preview'
  const liveBranch = repository.liveBranch || 'prod'

  /** Files saved in the preview that the live site does not show yet. */
  const pending = ref<{ path: string, status: string }[]>([])

  async function refreshPending() {
    if (!isDatabase) return
    try {
      const diff = await ofetch<{ path: string, status: string }[]>('/__nuxt_content/_live/diff', {
        query: { from: previewBranch, to: liveBranch },
        credentials: 'same-origin',
      })
      // Dot folders (`.studio/`) are the editor's own files, not content.
      pending.value = diff.filter(entry => !entry.path.split('/').some(segment => segment.startsWith('.')))
    }
    catch {
      pending.value = []
    }
  }

  return {
    isDatabase,
    previewUrl: repository.previewUrl || '',
    liveUrl: repository.liveUrl || '',
    previewHost: computed(() => hostname(repository.previewUrl) || previewBranch),
    liveHost: computed(() => hostname(repository.liveUrl) || liveBranch),
    publishPage: repository.publishPage || '',
    pending,
    refreshPending,
  }
})
