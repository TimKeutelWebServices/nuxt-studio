export function generateStemFromFsPath(fsPath: string) {
  return fsPath.split('.').slice(0, -1).join('.')
}

export const VIRTUAL_MEDIA_COLLECTION_NAME = 'public-assets' as const

/** Thumbnail size for media picker grid (matches ImagePreview dimensions). */
const THUMBNAIL_SIZE = 200

const IPX_PREFIX = '/__nuxt_studio/ipx'

/**
 * Builds an IPX thumbnail URL for the media picker.
 * Serves resized images (200x200) to avoid browser lag when displaying many large images.
 *
 * @param path - Media path (routePath or fsPath, e.g. `/images/arctic/arctic.jpg`) or full URL
 * @returns IPX thumbnail URL
 */
export function getMediaThumbnailUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path.slice(1) : path
  const modifiers = `s_${THUMBNAIL_SIZE}x${THUMBNAIL_SIZE},fit_cover`
  return `${IPX_PREFIX}/${modifiers}/${normalizedPath}`
}

/**
 * Builds an IPX URL for full-size image display (no resize modifiers).
 *
 * @param path - Media path (routePath or fsPath, e.g. `/images/arctic/arctic.jpg`) or full URL
 * @returns IPX full-size image URL
 */
export function getMediaFullUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path.slice(1) : path
  return `${IPX_PREFIX}/_/${normalizedPath}`
}

/**
 * Returns the URL to use for fetching media metadata (e.g. file size via HEAD).
 * Images use IPX; videos use the public path directly.
 *
 * @param path - Media path (routePath or fsPath)
 * @param isImage - Whether the media is an image (uses IPX) or video
 * @returns Relative URL for fetch
 */
export function getMediaFetchUrl(path: string, isImage: boolean): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  return isImage ? getMediaFullUrl(normalized) : normalized
}

/**
 * Field names that hold a media path by convention.
 *
 * Plain string fields and string arrays carry no schema hint about their
 * content, so the form falls back to the field name to decide whether to offer
 * the media picker.
 */
export const MEDIA_FIELD_KEYWORDS = [
  'image',
  'img',
  'src',
  'cover',
  'thumbnail',
  'avatar',
  'photo',
  'picture',
  'banner',
  'logo',
  'poster',
  'gallery',
]

/** True when any of the given names looks like a media field. */
export function isMediaFieldName(...names: (string | undefined)[]): boolean {
  return names.some((name) => {
    const lowercased = name?.toLowerCase()

    return lowercased ? MEDIA_FIELD_KEYWORDS.some(keyword => lowercased.includes(keyword)) : false
  })
}
