<template>
  <span><template v-for="(segment, index) in segments" :key="index"><sup v-if="segment.sup" class="ordinal">{{ segment.text }}</sup><template v-else>{{ segment.text }}</template></template></span>
</template>

<script setup>
  import { computed } from 'vue'
  import { splitOrdinals } from '@/utils/gradeFormatter'

  // Text with French ordinal suffixes raised: "1re-2e" → 1ʳᵉ-2ᵉ
  const props = defineProps({
    text: {
      type: String,
      default: '',
    },
  })

  const segments = computed(() => splitOrdinals(props.text))
</script>

<style scoped>
/* Raised without pushing the line apart */
.ordinal {
  line-height: 0;
}
</style>
