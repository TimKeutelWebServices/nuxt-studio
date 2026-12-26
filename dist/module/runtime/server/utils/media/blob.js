export async function listAllPathnames(list, prefix) {
  const pathnames = [];
  let cursor;
  do {
    const page = await list({ prefix, cursor });
    pathnames.push(...page.blobs.map(({ pathname }) => pathname));
    cursor = page.hasMore && page.cursor !== cursor ? page.cursor : void 0;
  } while (cursor);
  return pathnames;
}
