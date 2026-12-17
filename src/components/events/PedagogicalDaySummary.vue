<template>
  <span>
    {{ [$i18n(`events.daycare.${daycare.status ?? 'unknown'}`), daycare.status === 'open' && event.details.theme].filter(Boolean).join(' · ') }}
  </span>
</template>

<script setup>
  import { computed } from 'vue'

  const props = defineProps({
    event: { type: Object, required: true },
  })

  const daycare = computed(() => props.event.details.daycare ?? {})
</script>
