/** What every NuxtHub blob driver answers a `list()` call with, reduced to what is needed here. */
export interface BlobListPage {
  blobs: Array<{ pathname: string }>
  hasMore?: boolean
  cursor?: string
}

export type BlobListFn = (options: { prefix?: string, cursor?: string }) => Promise<BlobListPage>

/**
 * Every pathname below `prefix`, across all pages of the listing.
 *
 * `blob.list()` returns at most 1000 objects per call, sorted by name. Reading
 * only the first page raises no error, it silently cuts the library off in the
 * middle of the alphabet: folders sorted after the 1000th file are missing from
 * the tree, and creating one looks as if it had failed. It is written to the
 * bucket, but the list that is reloaded right after does not contain it.
 */
export async function listAllPathnames(list: BlobListFn, prefix?: string): Promise<string[]> {
  const pathnames: string[] = []
  let cursor: string | undefined

  do {
    const page = await list({ prefix, cursor })
    pathnames.push(...page.blobs.map(({ pathname }) => pathname))

    // A driver that hands out the same cursor again would never come to an end.
    cursor = page.hasMore && page.cursor !== cursor ? page.cursor : undefined
  } while (cursor)

  return pathnames
}
