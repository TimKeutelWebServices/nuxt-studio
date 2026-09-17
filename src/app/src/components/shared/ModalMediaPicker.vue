<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLocalStorage } from '@vueuse/core'
import { useStudio } from '../../composables/useStudio'
import { isImageFile, isVideoFile } from '../../utils/file'
import { filterDirectories, findDirectoryItem, findItemFromFsPath } from '../../utils/tree'
import type { TreeItem } from '../../types'
import { StudioFeature } from '../../types'
import ImagePreview from './media-picker/ImagePreview.vue'
import VideoPreview from './media-picker/VideoPreview.vue'

const ITEMS_PER_PAGE = 12

/** `''` stands for "all libraries" — no folder filter. */
const ALL_LIBRARIES = ''

const { mediaTree, context } = useStudio()
const { t } = useI18n()

const props = withDefaults(defineProps<{
  open: boolean
  type: 'image' | 'video'
  /**
   * Render the footer actions (upload, use an external URL).
   * Off for pickers that only have to *find* an existing media — a media form
   * field, where the upload lives in the media library and the field itself is
   * already a text input for an external URL.
   */
  actions?: boolean
  /**
   * Let the user pick several medias before confirming. Off by default: a
   * single-value field selects on click, which is one interaction instead of
   * two. Consumers that only hold one value still receive an array and use the
   * first entry.
   */
  multiple?: boolean
}>(), { actions: true, multiple: false })

const emit = defineEmits<{
  /** The picked medias, or `null` for "use an external URL". */
  select: [medias: TreeItem[] | null]
  cancel: []
}>()

const searchRef = useTemplateRef<{ $el: HTMLElement }>('searchInput')
const page = ref(1)
const search = ref('')
/**
 * The folder outlives the modal: reopening the picker lands back where the user
 * left off instead of on "all libraries", which meant clicking down the same
 * folders again on every insert.
 */
const selectedFolderFsPath = useLocalStorage('studio-media-picker-folder', ALL_LIBRARIES)
const expandedFolders = useLocalStorage<string[]>('studio-media-picker-expanded', [])
const selection = ref<TreeItem[]>([])

watch([search, selectedFolderFsPath], async ([newSearch], [prevSearch]) => {
  page.value = 1
  if (newSearch !== prevSearch) {
    await nextTick()
    searchRef.value?.$el.querySelector('input')?.focus()
  }
})

watch(() => props.open, (isOpen) => {
  if (isOpen) {
    search.value = ''
    page.value = 1
    selection.value = []
    // The stored folder may sit several levels deep — unfold the way down to it
    // so the tree shows where the listed medias come from.
    expandedFolders.value = [...new Set([...expandedFolders.value, ...ancestorFsPaths(selectedFolderFsPath.value)])]
  }
}, { immediate: true })

const folderTreeItems = computed<TreeItem[]>(() => [filterDirectories(mediaTree.rootItem.value)])
watch(folderTreeItems, (items) => {
  // The media tree arrives asynchronously: an empty one says nothing about the
  // stored folder, and dropping it there would defeat the whole point of
  // remembering it.
  if (!items[0]?.children?.length) {
    return
  }

  if (selectedFolderFsPath.value && !findItemFromFsPath(items, selectedFolderFsPath.value)) {
    selectedFolderFsPath.value = ALL_LIBRARIES
  }
}, { immediate: true })

const selectedFolderTreeItem = computed<TreeItem | undefined>({
  get() {
    if (!selectedFolderFsPath.value) {
      return undefined
    }

    return findItemFromFsPath(folderTreeItems.value, selectedFolderFsPath.value) ?? undefined
  },
  set(item) {
    if (!item?.fsPath) {
      return
    }

    selectedFolderFsPath.value = item.fsPath
  },
})

const selectedFolder = computed(() => {
  if (!selectedFolderFsPath.value) {
    return undefined
  }

  return findDirectoryItem(mediaTree.rootItem.value, selectedFolderFsPath.value)
})

const selectedFolderPath = computed(() => {
  if (!selectedFolder.value) {
    return t('studio.form.icon.allLibraries')
  }

  if (selectedFolder.value.type === 'root') {
    return t('studio.mediaPicker.rootFolder')
  }

  return `${mediaTree.rootItem.value.name}/${selectedFolder.value.fsPath}`
})

const allMediaFiles = computed<TreeItem[]>(() => {
  const medias: TreeItem[] = []

  const collectMedias = (items: TreeItem[]) => {
    for (const item of items) {
      if (item.type === 'file' && !item.fsPath.endsWith('.gitkeep') && isValidFileType(item)) {
        medias.push(item)
      }

      if (item.children?.length) {
        collectMedias(item.children)
      }
    }
  }

  collectMedias(mediaTree.root.value)

  return medias
})

const mediaFiles = computed<TreeItem[]>(() => {
  if (!selectedFolder.value) {
    return allMediaFiles.value
  }

  return (selectedFolder.value.children || []).filter((item): item is TreeItem => {
    return item.type === 'file' && !item.fsPath.endsWith('.gitkeep') && isValidFileType(item)
  })
})

const filteredMediaFiles = computed(() => {
  const query = search.value.trim().toLowerCase()

  if (!query) {
    return mediaFiles.value
  }

  return mediaFiles.value.filter(file => file.fsPath.toLowerCase().includes(query))
})

const paginatedMediaFiles = computed(() => {
  const start = (page.value - 1) * ITEMS_PER_PAGE
  return filteredMediaFiles.value.slice(start, start + ITEMS_PER_PAGE)
})

const paginationTotal = computed(() => Math.max(filteredMediaFiles.value.length, 1))

const totalPages = computed(() => Math.ceil(filteredMediaFiles.value.length / ITEMS_PER_PAGE))
watch(totalPages, (total) => {
  if (page.value > total && total > 0) {
    page.value = total
  }
})

const selectedFsPaths = computed(() => new Set(selection.value.map(media => media.fsPath)))

const handleUpload = async () => {
  await context.switchFeature(StudioFeature.Media)
  emit('cancel')
}

const handleUseExternal = () => {
  emit('select', null)
}

const handleShowAllMedia = () => {
  selectedFolderFsPath.value = ALL_LIBRARIES
}

const handleMediaClick = (media: TreeItem) => {
  if (!props.multiple) {
    emit('select', [media])
    return
  }

  toggleMedia(media)
}

const handleConfirm = () => {
  if (!selection.value.length) {
    return
  }

  emit('select', [...selection.value])
}

/** Selection order is kept: a single-value consumer uses the first pick. */
function toggleMedia(media: TreeItem) {
  selection.value = selectedFsPaths.value.has(media.fsPath)
    ? selection.value.filter(item => item.fsPath !== media.fsPath)
    : [...selection.value, media]
}

function selectionIndex(media: TreeItem) {
  return selection.value.findIndex(item => item.fsPath === media.fsPath)
}

/** `images/arctic/detail` → `['/', 'images', 'images/arctic', 'images/arctic/detail']`. */
function ancestorFsPaths(fsPath: string): string[] {
  const segments = fsPath.split('/').filter(Boolean)

  return [
    mediaTree.rootItem.value.fsPath,
    ...segments.map((_, index) => segments.slice(0, index + 1).join('/')),
  ]
}

function isValidFileType(item: TreeItem) {
  if (props.type === 'image') {
    return isImageFile(item.fsPath)
  }
  if (props.type === 'video') {
    return isVideoFile(item.fsPath)
  }
  return false
}
</script>

<template>
  <UModal
    :open="open"
    :title="t(`studio.mediaPicker.${type}.title`)"
    :description="t(`studio.mediaPicker.${type}.description`)"
    :ui="{ content: 'max-w-5xl', body: 'flex flex-col gap-4' }"
    @update:open="(value: boolean) => !value && emit('cancel')"
  >
    <template #body>
      <div class="flex h-96 min-h-0 flex-col gap-4">
        <UInput
          ref="searchInput"
          v-model="search"
          color="neutral"
          variant="outline"
          size="xs"
          :placeholder="t('studio.mediaPicker.searchPlaceholder')"
          autofocus
          icon="i-lucide-search"
          class="w-full max-w-sm shrink-0"
        />

        <div
          v-if="allMediaFiles.length === 0"
          class="py-4 text-center text-muted"
        >
          <UIcon
            :name="type === 'image' ? 'i-lucide-image-off' : 'i-lucide-video-off'"
            class="mx-auto mb-2 size-8"
          />
          <p class="text-sm">
            {{ t(`studio.mediaPicker.${type}.notAvailable`) }}
          </p>
        </div>

        <div
          v-else
          class="grid min-h-0 flex-1 overflow-y-auto lg:overflow-hidden lg:grid-cols-[200px_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)]"
        >
          <!-- Left header -->
          <div class="flex items-center justify-between gap-2 border-r border-default pr-4">
            <span class="text-xs font-medium uppercase tracking-wider">
              {{ t('studio.headings.directories') }}
            </span>

            <UButton
              color="neutral"
              :variant="selectedFolderFsPath ? 'outline' : 'soft'"
              icon="i-lucide-layout-grid"
              size="2xs"
              @click="handleShowAllMedia"
            >
              {{ t('studio.form.icon.allLibraries') }}
            </UButton>
          </div>

          <!-- Right header -->
          <div class="flex items-center justify-between gap-3 pl-4">
            <div class="flex min-w-0 items-center gap-1.5">
              <p class="shrink-0 text-xs font-medium uppercase tracking-wider">
                {{ t('studio.headings.media') }}
              </p>
              <span class="h-3 w-px shrink-0 bg-default" />
              <p class="truncate text-xs text-muted">
                {{ selectedFolderPath }}
              </p>
            </div>

            <UBadge
              :label="filteredMediaFiles.length.toString()"
              color="neutral"
              variant="soft"
              size="sm"
            />
          </div>

          <!-- Left content: tree -->
          <div class="min-h-0 overflow-y-auto border-r border-default pt-2 pr-4">
            <UTree
              v-model="selectedFolderTreeItem"
              v-model:expanded="expandedFolders"
              :items="folderTreeItems"
              :get-key="(item: TreeItem) => item.fsPath"
              label-key="name"
              color="neutral"
              size="sm"
              class="min-w-0"
            >
              <template #item-label="{ item }">
                {{ item.type === 'root' ? t('studio.mediaPicker.rootFolder') : item.name }}
              </template>
            </UTree>
          </div>

          <!-- Right content: media -->
          <div class="min-h-0 min-w-0 flex flex-col gap-4 pt-2 pl-4">
            <div
              v-if="filteredMediaFiles.length === 0"
              class="flex min-h-0 flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-default px-6 text-center text-muted"
            >
              <UIcon
                :name="type === 'image' ? 'i-lucide-image-off' : 'i-lucide-video-off'"
                class="size-8"
              />

              <p class="mt-3 text-sm text-highlighted">
                {{ selectedFolderFsPath ? t(`studio.mediaPicker.${type}.notAvailableInFolder`, { fsPath: selectedFolderPath }) : t(`studio.mediaPicker.${type}.notAvailable`) }}
              </p>
            </div>

            <!--
              `overflow-y-auto` is what keeps a full page of thumbnails inside
              this column: without it the grid grew past the modal body and drew
              over the pagination buttons underneath.
            -->
            <div
              v-else
              class="grid min-h-0 flex-1 content-start overflow-y-auto grid-cols-3 gap-3 pb-1 sm:grid-cols-4 xl:grid-cols-5"
            >
              <UTooltip
                v-for="media in paginatedMediaFiles"
                :key="media.fsPath"
                :text="media.fsPath"
                :delay-duration="0"
                arrow
              >
                <button
                  type="button"
                  class="group relative aspect-square w-full cursor-pointer rounded-lg"
                  :class="selectedFsPaths.has(media.fsPath) && 'ring-2 ring-primary'"
                  :aria-pressed="multiple ? selectedFsPaths.has(media.fsPath) : undefined"
                  @click="handleMediaClick(media)"
                >
                  <ImagePreview
                    v-if="type === 'image'"
                    :media="media"
                  />
                  <VideoPreview
                    v-else-if="type === 'video'"
                    :media="media"
                  />

                  <span
                    v-if="multiple"
                    class="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full text-[10px] font-semibold transition-colors"
                    :class="selectedFsPaths.has(media.fsPath)
                      ? 'bg-primary text-inverted'
                      : 'bg-default/80 text-muted opacity-0 group-hover:opacity-100'"
                  >
                    <template v-if="selectedFsPaths.has(media.fsPath)">
                      {{ selectionIndex(media) + 1 }}
                    </template>
                    <UIcon
                      v-else
                      name="i-lucide-plus"
                      class="size-3"
                    />
                  </span>
                </button>
              </UTooltip>
            </div>
          </div>
        </div>

        <UPagination
          v-model:page="page"
          :total="paginationTotal"
          :items-per-page="ITEMS_PER_PAGE"
          :sibling-count="1"
          size="xs"
          show-edges
          class="ml-auto shrink-0"
        />
      </div>
    </template>

    <template
      v-if="actions || multiple"
      #footer
    >
      <div class="flex w-full items-center gap-2">
        <p
          v-if="multiple"
          class="text-xs text-muted"
        >
          {{ t('studio.mediaPicker.selectedCount', { count: selection.length }) }}
        </p>

        <div class="flex gap-2 ml-auto">
          <template v-if="actions">
            <UButton
              variant="solid"
              icon="i-lucide-upload"
              @click="handleUpload"
            >
              {{ t(`studio.mediaPicker.${type}.upload`) }}
            </UButton>

            <UButton
              variant="outline"
              icon="i-lucide-link"
              @click="handleUseExternal"
            >
              {{ t(`studio.mediaPicker.${type}.useExternal`) }}
            </UButton>
          </template>

          <UButton
            v-if="multiple"
            variant="solid"
            icon="i-lucide-check"
            :disabled="selection.length === 0"
            @click="handleConfirm"
          >
            {{ t('studio.mediaPicker.confirm') }}
          </UButton>
        </div>
      </div>
    </template>
  </UModal>
</template>
