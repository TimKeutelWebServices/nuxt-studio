<script setup lang="ts">
import { computed, ref } from 'vue'
import { Image } from '@unpic/vue'
import { getMediaThumbnailUrl } from '../../../utils/media'
import type { TreeItem } from '../../../types'
import ModalMediaPicker from '../../shared/ModalMediaPicker.vue'

const model = defineModel<string[]>({ default: () => [] })

const isPickerOpen = ref(false)

const items = computed(() => (model.value || []).map((value, index) => ({
  index,
  value,
  src: thumbnailSrc(value),
})))

/** External URLs are shown as they are; repository paths go through IPX, like the picker's thumbnails. */
function thumbnailSrc(value: string) {
  return /^(?:https?:)?\/\//.test(value) ? value : getMediaThumbnailUrl(value)
}

/**
 * The picker runs in multi-selection mode, so a whole gallery can be filled in
 * one go. Medias already in the gallery are skipped instead of being appended
 * twice.
 */
function handleSelect(medias: TreeItem[] | null) {
  const current = model.value || []
  const existing = new Set(current)
  const added = (medias || [])
    .map(media => media.routePath || media.fsPath)
    .filter(path => path && !existing.has(path))

  if (added.length) {
    model.value = [...current, ...added]
  }

  isPickerOpen.value = false
}

function removeItem(index: number) {
  model.value = (model.value || []).filter((_, i) => i !== index)
}

function moveItem(index: number, offset: number) {
  const values = model.value || []

  // Wrap around, like the array input's move buttons do.
  let newIndex = index + offset
  if (newIndex < 0) newIndex = values.length - 1
  if (newIndex > values.length - 1) newIndex = 0

  const result = [...values];
  [result[index], result[newIndex]] = [result[newIndex], result[index]]

  model.value = result
}
</script>

<template>
  <div class="mt-1 flex flex-col gap-2">
    <div class="grid grid-cols-3 gap-2">
      <UTooltip
        v-for="item in items"
        :key="`${item.index}-${item.value}`"
        :text="item.value"
        :delay-duration="0"
        arrow
      >
        <div class="group relative aspect-square overflow-hidden rounded border border-muted bg-muted">
          <Image
            :src="item.src"
            width="120"
            height="120"
            layout="constrained"
            :alt="item.value"
            class="size-full object-cover"
          />

          <div class="absolute inset-x-0 bottom-0 flex items-center justify-center gap-0.5 bg-default/80 p-0.5 opacity-0 transition-opacity group-hover:opacity-100">
            <UButton
              variant="ghost"
              color="neutral"
              size="2xs"
              icon="i-lucide-arrow-left"
              :aria-label="$t('studio.form.media.moveImageBackward')"
              @click="moveItem(item.index, -1)"
            />
            <UButton
              variant="ghost"
              color="neutral"
              size="2xs"
              icon="i-lucide-arrow-right"
              :aria-label="$t('studio.form.media.moveImageForward')"
              @click="moveItem(item.index, 1)"
            />
            <UButton
              variant="ghost"
              color="neutral"
              size="2xs"
              icon="i-lucide-trash"
              :aria-label="$t('studio.form.media.removeImage')"
              @click="removeItem(item.index)"
            />
          </div>
        </div>
      </UTooltip>

      <button
        type="button"
        class="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded border border-dashed border-muted text-muted transition-colors hover:border-default hover:text-default"
        @click="isPickerOpen = true"
      >
        <UIcon
          name="i-lucide-plus"
          class="size-4"
        />
        <span class="px-1 text-center text-[10px] leading-tight">
          {{ $t('studio.form.media.addImages') }}
        </span>
      </button>
    </div>

    <!--
      Same picker as the single media field, in multi-selection mode: a gallery
      is filled in one pass instead of one modal per image. `actions` is off
      because there is no text input here to paste an external URL into.
    -->
    <ModalMediaPicker
      :open="isPickerOpen"
      type="image"
      multiple
      :actions="false"
      @select="handleSelect"
      @cancel="isPickerOpen = false"
    />
  </div>
</template>
