import { ofetch } from 'ofetch'
import { consola } from 'consola'
import type { GitOptions, GitProviderAPI, GitFile, RawFile, CommitResult, PublishTarget } from '../../types'
import { DraftStatus } from '../../types/draft'
import { fromBase64ToUTF8 } from '../string'

const logger = consola.withTag('Nuxt Studio')

/** Store paths are relative to the content directory; Studio passes `content/<fsPath>`. */
function toStorePath(path: string): string | null {
  const match = path.replace(/^\/+/, '').match(/^content\/(.+)$/)
  return match ? match[1]! : null
}

interface StoredFile { path: string, content: string, rev: number, updatedAt: string }

/**
 * Live content provider (TKWS fork, POSTGRES-LIVE.md): instead of committing
 * to a Git repository, files are saved into the database through the routes
 * the TKWS fork of @nuxt/content serves in live mode
 * (`/__nuxt_content/_live/*`, same origin, authorised by the Studio session).
 *
 * `branch` is the environment written to (default `preview`). The revision of
 * every fetched file travels with the save, so a file someone else changed in
 * the meantime is refused (409) instead of overwritten.
 *
 * A save with `target: 'live'` is published right after: the saved files are
 * promoted from `branch` to `liveBranch` (default `prod`) — the same step as
 * publishing them later from the preview, only without the wait.
 */
export function createDatabaseProvider(options: GitOptions): GitProviderAPI {
  const env = options.branch || 'preview'
  const liveEnv = options.liveBranch || 'prod'
  const revisions = new Map<string, number>()
  const files = new Map<string, GitFile>()
  const api = ofetch.create({ baseURL: '/__nuxt_content/_live', credentials: 'same-origin' })

  async function fetchFile(path: string, { cached = false }: { cached?: boolean } = {}): Promise<GitFile | null> {
    const storePath = toStorePath(path)
    if (!storePath) {
      return null
    }
    const known = cached ? files.get(storePath) : undefined
    if (known) {
      return known
    }
    try {
      const stored = await api<StoredFile>('/files', { query: { path: storePath, env } })
      revisions.set(storePath, stored.rev)
      const file: GitFile = {
        provider: 'database',
        name: storePath.split('/').pop()!,
        path,
        sha: String(stored.rev),
        size: stored.content.length,
        url: '',
        content: stored.content,
        encoding: 'utf-8',
      }
      files.set(storePath, file)
      return file
    }
    catch (error) {
      if ((error as { status?: number }).status === 404) {
        revisions.set(storePath, 0)
        return null
      }
      logger.error(`Failed to fetch file from the database: ${storePath}`, error)
      return null
    }
  }

  async function commitFiles(raw: RawFile[], message: string, { target = 'preview' }: { target?: PublishTarget } = {}): Promise<CommitResult | null> {
    const changes = raw
      .filter(file => file.status !== DraftStatus.Pristine)
      .flatMap((file) => {
        const storePath = toStorePath(file.path)
        if (!storePath) {
          logger.warn(`Not a content file, skipped: ${file.path}`)
          return []
        }
        const content = file.status === DraftStatus.Deleted || file.content === null
          ? null
          : file.encoding === 'base64' ? fromBase64ToUTF8(file.content) : file.content
        return [{ path: storePath, content, rev: revisions.get(storePath) }]
      })
    if (!changes.length) {
      return null
    }

    const result = await api<{ revision: number, files: { path: string, rev: number | null }[], materialized?: { ok: boolean, error?: string } }>('/commit', {
      method: 'POST',
      body: { env, message, files: changes },
    })
    for (const file of result.files) {
      if (file.rev === null) {
        revisions.delete(file.path)
      }
      else {
        revisions.set(file.path, file.rev)
      }
      files.delete(file.path)
    }
    if (result.materialized && !result.materialized.ok) {
      logger.error('Saved, but the preview could not be rebuilt:', result.materialized.error)
    }

    if (target === 'live' && env !== liveEnv) {
      const published = await api<{ materialized?: { ok: boolean, error?: string } | null }>('/promote', {
        method: 'POST',
        body: { from: env, to: liveEnv, paths: changes.map(change => change.path), message },
      })
      if (published.materialized && !published.materialized.ok) {
        // Stored in both environments, but the live site still renders the old
        // state — that is a failure from the editor's point of view.
        throw new Error(`Saved and published, but the live site could not be rebuilt: ${published.materialized.error ?? 'unknown error'}`)
      }
    }

    return { success: true, commitSha: String(result.revision), url: '' }
  }

  return {
    fetchFile,
    commitFiles,
    getRepositoryUrl: () => '',
    getBranchUrl: () => '',
    getCommitUrl: () => '',
    getFileUrl: () => '',
    getRepositoryInfo: () => ({ owner: '', repo: '', branch: env, provider: 'database' }),
  }
}
