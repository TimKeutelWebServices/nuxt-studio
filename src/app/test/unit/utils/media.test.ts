import { describe, it, expect } from 'vitest'
import { isMediaFieldName } from '../../../src/utils/media'

describe('isMediaFieldName', () => {
  it('should detect a single media field', () => {
    expect(isMediaFieldName('image')).toBe(true)
    expect(isMediaFieldName('cover')).toBe(true)
    expect(isMediaFieldName('thumbnail')).toBe(true)
  })

  it('should detect a gallery field', () => {
    expect(isMediaFieldName('gallery')).toBe(true)
    expect(isMediaFieldName('images')).toBe(true)
    expect(isMediaFieldName('photoGallery')).toBe(true)
  })

  it('should ignore the case of the name', () => {
    expect(isMediaFieldName('CoverImage')).toBe(true)
    expect(isMediaFieldName('BANNER')).toBe(true)
  })

  it('should not detect a non media field', () => {
    expect(isMediaFieldName('title')).toBe(false)
    expect(isMediaFieldName('description')).toBe(false)
    expect(isMediaFieldName('tags')).toBe(false)
  })

  it('should accept several names and skip the undefined ones', () => {
    expect(isMediaFieldName(undefined, 'title', 'Cover')).toBe(true)
    expect(isMediaFieldName(undefined, undefined)).toBe(false)
    expect(isMediaFieldName()).toBe(false)
  })
})
