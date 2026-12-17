<template>
  <span>
    {{ [DAYCARE_STATUSES.includes(daycare.status) && $i18n(`events.daycare.${daycare.status}`), isDaycareOpen(event) && event.details.theme].filter(Boolean).join(' · ') }}
  </span>
</template>

<script setup>
  import { computed } from 'vue'
  import { DAYCARE_STATUSES, isDaycareOpen } from '@/config/eventTypes'

  const props = defineProps({
    event: { type: Object, required: true },
  })

  const daycare = computed(() => props.event.details.daycare ?? {})
</script>
