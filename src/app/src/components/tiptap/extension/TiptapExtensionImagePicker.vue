<script setup lang="ts">
import type { NodeViewProps } from '@tiptap/vue-3'
import { NodeViewWrapper } from '@tiptap/vue-3'
import { ref } from 'vue'
import type { TreeItem } from '../../../types'

const props = defineProps<NodeViewProps>()

const isOpen = ref(true)

const handleImageSelect = (images: TreeItem[] | null) => {
  const pos = props.getPos()

  if (typeof pos === 'number') {
    // The picker runs in multi-selection mode here: every picked image becomes
    // its own node, in the order they were picked. `null` (use an external URL)
    // and an empty selection still insert one empty image to type a URL into.
    const nodes = (images?.length ? images : [null]).map(image => ({
      type: 'image',
      attrs: {
        props: {
          src: image?.routePath || '',
          alt: image?.name || '',
        },
      },
    }))

    props.editor
      .chain()
      .focus()
      .deleteRange({ from: pos, to: pos + 1 })
      .insertContentAt(pos, nodes)
      .run()
  }

  isOpen.value = false
}

const handleCancel = () => {
  const pos = props.getPos()

  if (typeof pos === 'number') {
    props.editor
      .chain()
      .focus()
      .deleteRange({ from: pos, to: pos + 1 })
      .run()
  }

  isOpen.value = false
}
</script>

<template>
  <NodeViewWrapper>
    <ModalMediaPicker
      :open="isOpen"
      type="image"
      multiple
      @select="handleImageSelect"
      @cancel="handleCancel"
    />
  </NodeViewWrapper>
</template>
