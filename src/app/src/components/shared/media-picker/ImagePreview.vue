<script setup lang="ts">
import { computed } from 'vue'
import { Image } from '@unpic/vue'
import { getMediaFullUrl, getMediaThumbnailUrl } from '../../../utils/media'
import type { TreeItem } from '../../../types'

const props = defineProps<{
  media: TreeItem
  /** When true, displays full-size image instead of thumbnail. */
  fullSize?: boolean
}>()

const emit = defineEmits<{
  loaded: [dimensions: { width: number, height: number }]
}>()

const imageSrc = computed(() => {
  const path = props.media.routePath || props.media.fsPath
  return props.fullSize ? getMediaFullUrl(path) : getMediaThumbnailUrl(path)
})

function handleImageLoad(event: Event) {
  const img = event.target as HTMLImageElement
  if (img?.naturalWidth && img?.naturalHeight) {
    emit('loaded', { width: img.naturalWidth, height: img.naturalHeight })
  }
}
</script>

<template>
  <div
    :class="[
      'relative overflow-hidden rounded-lg border border-default bg-elevated transition-all',
      !fullSize && 'size-full hover:border-muted hover:ring-1 hover:ring-muted',
    ]"
  >
    <img
      v-if="fullSize"
      :src="imageSrc"
      :alt="media.name"
      class="object-contain w-full max-h-96"
      @load="handleImageLoad"
    >
    <!--
      `constrained`, not `fixed`: a fixed layout writes an inline 200x200 onto
      the image, which no class can override, so every thumbnail grew past its
      grid cell and the grid drew over whatever sat below it.
    -->
    <Image
      v-else
      :src="imageSrc"
      width="200"
      height="200"
      layout="constrained"
      :alt="media.name"
      class="size-full object-cover aspect-square"
    />
  </div>
</template>
