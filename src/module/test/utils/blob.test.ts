import { describe, it, expect, vi } from 'vitest'
import { listAllPathnames, type BlobListFn } from '../../src/runtime/server/utils/media/blob'

// A bucket that answers like S3/R2: sorted by name, `pageSize` objects per call,
// continued with the cursor of the previous answer.
function bucket(pathnames: string[], pageSize = 1000) {
  const sorted = [...pathnames].sort()

  return vi.fn<BlobListFn>(async ({ prefix = '', cursor }) => {
    const matching = sorted.filter(pathname => pathname.startsWith(prefix))
    const start = cursor ? Number(cursor) : 0
    const end = start + pageSize
    const hasMore = end < matching.length

    return {
      blobs: matching.slice(start, end).map(pathname => ({ pathname })),
      hasMore,
      cursor: hasMore ? String(end) : undefined,
    }
  })
}

describe('listAllPathnames', () => {
  it('should return folders that come after the first 1000 files', async () => {
    const photos = Array.from({ length: 1040 }, (_, i) => `studio/portfolio/landhausstil/${String(i).padStart(4, '0')}.jpg`)
    const folders = ['studio/portfolio/paare/.gitkeep', 'studio/portfolio/portrait/.gitkeep', 'studio/workshops/.gitkeep']
    const list = bucket([...photos, ...folders])

    const result = await listAllPathnames(list, 'studio/')

    expect(result).toHaveLength(1043)
    expect(result).toEqual(expect.arrayContaining(folders))
    expect(list).toHaveBeenCalledTimes(2)
  })

  it('should keep the prefix on every page and add nothing from outside of it', async () => {
    const list = bucket(['a/1.jpg', 'studio/1.jpg', 'studio/2.jpg', 'studio/3.jpg', 'z/1.jpg'], 2)

    expect(await listAllPathnames(list, 'studio/')).toEqual(['studio/1.jpg', 'studio/2.jpg', 'studio/3.jpg'])
    expect(list.mock.calls.map(([options]) => options.prefix)).toEqual(['studio/', 'studio/'])
  })

  it('should ask once when everything fits on one page', async () => {
    const list = bucket(['1.jpg', '2.jpg'])

    expect(await listAllPathnames(list)).toEqual(['1.jpg', '2.jpg'])
    expect(list).toHaveBeenCalledTimes(1)
  })

  it('should return an empty list for an empty bucket', async () => {
    expect(await listAllPathnames(bucket([]))).toEqual([])
  })

  it('should stop when a driver keeps handing out the same cursor', async () => {
    const list = vi.fn<BlobListFn>(async () => ({ blobs: [{ pathname: '1.jpg' }], hasMore: true, cursor: 'same' }))

    await listAllPathnames(list)

    expect(list).toHaveBeenCalledTimes(2)
  })
})
