<template>
  <span>{{ parts.join(' · ') }}</span>
</template>

<script setup>
  import { computed } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useEventAudience } from '@/composables/useEventAudience'
  import { useTranslate } from '@/composables/useTranslate'
  import { formatTimeRange } from '@/utils/eventDates'

  const props = defineProps({
    event: { type: Object, required: true },
    // Without the help count, where the needs are listed right below
    hideNeeds: { type: Boolean, default: false },
  })

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const { audienceLabel } = useEventAudience()

  // "9 h à 11 h 30 · Les bélugas qui chantent · Aide : 1 sur 2"
  const parts = computed(() => {
    const { details, needsList } = props.event
    const wanted = needsList.reduce((sum, need) => sum + need.quantity, 0)
    const filled = needsList.reduce((sum, need) => sum + Math.min(need.filled, need.quantity), 0)
    return [
      formatTimeRange(details.startTime, details.endTime, bananaI18n.locale),
      audienceLabel(props.event),
      wanted > 0 && !props.hideNeeds && $i18n('events.needs.summary', filled, wanted),
    ].filter(Boolean)
  })
</script>
