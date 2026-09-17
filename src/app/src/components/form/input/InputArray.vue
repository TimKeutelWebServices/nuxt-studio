<script setup lang="ts">
import type { FormItem } from '../../../types'
import { formItemInputLabel } from '../../../utils/form'
import { isMediaFieldName } from '../../../utils/media'
import type { PropType } from 'vue'
import { computed, nextTick, ref } from 'vue'
import InputMediaArray from './InputMediaArray.vue'

const props = defineProps({
  formItem: {
    type: Object as PropType<FormItem>,
    default: () => ({}),
  },
  level: {
    type: Number,
    default: 1,
  },
})

const model = defineModel({ type: Array as PropType<unknown[]>, default: () => [] })

const itemsType = computed(() => props.formItem?.type)
const itemsLabel = computed(() =>
  props.formItem?.title ? formItemInputLabel(props.formItem) : '',
)

/**
 * The item form is built as `#<arrayKey>/items`, so the array's own field name
 * is the first segment — the only hint a string array gives about its content.
 */
const arrayFieldKey = computed(() => props.formItem?.id?.split('/')[0]?.replace('#', '') || '')

/**
 * Image galleries: an array of media paths. Rendered as thumbnails filled from
 * the media picker instead of the text badges a string array gets, which is
 * what a single media field already does.
 */
const isMediaArray = computed(() => {
  if (itemsType.value === 'media') {
    return true
  }

  if (itemsType.value !== 'string') {
    return false
  }

  return isMediaFieldName(arrayFieldKey.value, props.formItem?.key, props.formItem?.title)
})

const activeIndex = ref<number | null>(null)
const stringEditingValue = ref('')

// Computed items for display
const items = computed(() => {
  return (model.value || []).map((item, index) => ({
    key: index,
    index,
    value: item,
    label: getItemLabel(item, index),
  }))
})

const LABEL_KEYS = ['title', 'label', 'name']

function getItemLabel(item: unknown, index: number) {
  const isObject = itemsType.value === 'object'
    && typeof item === 'object'
    && item !== null

  if (isObject) {
    const obj = item as Record<string, unknown>
    const priorityValue = LABEL_KEYS.map(key => obj[key]).find(value => typeof value === 'string' && value)
    const firstString = priorityValue ?? Object.values(obj).find(value => typeof value === 'string' && value)
    return `${index + 1}: ${firstString || '—'}`
  }

  return `${itemsLabel.value} ${index + 1}`
}

// Increment level for nested items
const childLevel = computed(() => props.level + 1)

function addItem() {
  const newItem = itemsType.value === 'object' ? {} : ''

  model.value = [...(model.value || []), newItem]

  // Auto-focus new string item
  if (itemsType.value === 'string') {
    nextTick(() => {
      startStringEditing(model.value.length - 1)
    })
  }
}

function deleteItem(index: number) {
  model.value = model.value.filter((_, i) => i !== index)
  if (activeIndex.value === index) {
    activeIndex.value = null
  }
}

function startStringEditing(index: number, value?: unknown) {
  activeIndex.value = index
  stringEditingValue.value = String(value || '')
}

function saveStringEditing() {
  if (activeIndex.value !== null) {
    model.value = model.value.map((item, i) =>
      i === activeIndex.value ? stringEditingValue.value : item,
    )
  }
  activeIndex.value = null
  stringEditingValue.value = ''
}

function updateItem(index: number, value: unknown) {
  model.value = model.value.map((item, i) => i === index ? value : item)
}

function moveItem(index: number, offset: number) {
  // Determine the index to which to move this item
  let newIndex = index + offset
  if (newIndex < 0) newIndex = model.value.length - 1
  if (newIndex > model.value.length - 1) newIndex = 0

  // Save the current active item
  const activeItem = activeIndex.value !== null
    ? model.value[activeIndex.value]
    : null

  // Swap items
  const result = [...model.value];
  [result[index], result[newIndex]] = [result[newIndex], result[index]]
  model.value = result

  // Change the active item to be the same item it was before the swap
  if (activeItem !== null) {
    activeIndex.value = result.findIndex(item => item === activeItem)
  }
}
</script>

<template>
  <div>
    <!-- Array of medias (gallery) -->
    <template v-if="isMediaArray">
      <InputMediaArray v-model="(model as string[])" />
    </template>

    <!-- Array of Objects -->
    <template v-else-if="itemsType === 'object'">
      <div class="flex flex-col gap-2 mt-2">
        <Collapsible
          v-for="item in items"
          :key="item.index"
          :open="activeIndex === item.index"
          :label="item.label"
          class="group/item"
          @update:open="(open: boolean) => activeIndex = open ? item.index : null"
        >
          <template #actions>
            <UButton
              variant="ghost"
              color="neutral"
              size="2xs"
              icon="i-lucide-arrow-up"
              class="opacity-0 group-hover/item:opacity-100 transition-opacity"
              :aria-label="$t('studio.form.array.moveItemUp')"
              @click.stop="moveItem(item.index, -1)"
            />
            <UButton
              variant="ghost"
              color="neutral"
              size="2xs"
              icon="i-lucide-arrow-down"
              class="opacity-0 group-hover/item:opacity-100 transition-opacity"
              :aria-label="$t('studio.form.array.moveItemDown')"
              @click.stop="moveItem(item.index, 1)"
            />
            <UButton
              variant="ghost"
              color="neutral"
              size="2xs"
              icon="i-lucide-trash"
              class="opacity-0 group-hover/item:opacity-100 transition-opacity"
              :aria-label="$t('studio.form.array.deleteItem')"
              @click.stop="deleteItem(item.index)"
            />
          </template>

          <InputWrapper
            :model-value="item.value"
            :form-item="formItem"
            :level="childLevel"
            @update:model-value="updateItem(item.index, $event)"
          />
        </Collapsible>
      </div>
    </template>

    <!-- Array of Strings -->
    <template v-else-if="itemsType === 'string'">
      <div class="flex flex-wrap items-center gap-1.5">
        <UBadge
          v-for="item in items"
          :key="item.label"
          variant="subtle"
          color="neutral"
          size="xs"
          class="min-w-0"
        >
          <UInput
            v-if="activeIndex === item.index"
            v-model="stringEditingValue"
            size="xs"
            variant="none"
            class="w-24 -my-1"
            autofocus
            @keypress.enter="saveStringEditing"
            @blur="saveStringEditing"
          />
          <span
            v-else
            class="truncate max-w-32 text-xs"
          >
            {{ item.value }}
          </span>

          <div class="flex items-center shrink-0">
            <UButton
              variant="ghost"
              color="neutral"
              size="2xs"
              :icon="activeIndex === item.index ? 'i-lucide-check' : 'i-lucide-pencil'"
              :class="{ 'font-medium': activeIndex === item.index }"
              :aria-label="$t('studio.form.editItem')"
              @click.stop="activeIndex === item.index ? saveStringEditing() : startStringEditing(item.index, item.value)"
            />
            <UButton
              variant="ghost"
              color="neutral"
              size="2xs"
              :icon="activeIndex === item.index ? 'i-lucide-x' : 'i-lucide-trash'"
              :aria-label="$t('studio.form.deleteItem')"
              @click.stop="deleteItem(item.index)"
            />
          </div>
        </UBadge>
      </div>
    </template>

    <!-- Unsupported type fallback -->
    <div
      v-else
      class="flex items-center justify-center py-2 rounded-lg border border-dashed border-muted"
    >
      <p class="text-xs text-muted">
        {{ $t('studio.form.array.unsupportedType', { type: itemsType || '' }) }}
      </p>
    </div>

    <!-- Add button — the gallery has its own add tile -->
    <div
      v-if="itemsType && !isMediaArray"
      class="flex"
      :class="{ 'justify-end': items.length > 0 }"
    >
      <UButton
        variant="link"
        color="neutral"
        size="xs"
        icon="i-lucide-plus"
        @click="addItem"
      >
        {{ $t('studio.form.array.addItem', { label: itemsLabel.toLowerCase() }) }}
      </UButton>
    </div>
  </div>
</template>
