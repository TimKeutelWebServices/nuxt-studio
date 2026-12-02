import { describe, it, expect, vi, beforeEach } from 'vitest'
import { DraftStatus } from '../../../src/types/draft'

const calls: { url: string, options: Record<string, unknown> }[] = []
vi.mock('ofetch', () => ({
  ofetch: {
    create: () => async (url: string, options: Record<string, unknown> = {}) => {
      calls.push({ url, options })
      if (url === '/files') return { path: 'site/about.md', content: 'old', rev: 3, updatedAt: '' }
      if (url === '/commit') return { revision: 9, files: [{ path: 'site/about.md', rev: 4 }], materialized: { ok: true } }
      if (url === '/promote') return { materialized: { ok: true } }
      throw new Error(`unexpected ${url}`)
    },
  },
}))

const { createDatabaseProvider } = await import('../../../src/utils/providers/database')

const provider = () => createDatabaseProvider({ provider: 'database', branch: 'preview', liveBranch: 'prod' } as never)
const file = { path: 'content/site/about.md', content: 'new', status: DraftStatus.Updated }

describe('database provider', () => {
  beforeEach(() => {
    calls.length = 0
  })

  it('saves into the preview only by default', async () => {
    const api = provider()
    await api.fetchFile('content/site/about.md')
    await api.commitFiles([file], 'msg')
    expect(calls.map(c => c.url)).toEqual(['/files', '/commit'])
    expect(calls[1]!.options.body).toEqual({ env: 'preview', message: 'msg', files: [{ path: 'site/about.md', content: 'new', rev: 3 }] })
  })

  it('publishes exactly the saved files when the target is live', async () => {
    const api = provider()
    await api.fetchFile('content/site/about.md')
    await api.commitFiles([file], 'msg', { target: 'live' })
    expect(calls.map(c => c.url)).toEqual(['/files', '/commit', '/promote'])
    expect(calls[2]!.options.body).toEqual({ from: 'preview', to: 'prod', paths: ['site/about.md'], message: 'msg' })
  })
})
