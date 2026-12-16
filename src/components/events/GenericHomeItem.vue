<template>
  <div>
    <div class="text-body-large font-weight-medium">{{ eventTitle(item.event, $i18n) }}</div>
    <div class="text-body-medium text-medium-emphasis">{{ formatEventDates(item.event, locale) }}</div>
  </div>
</template>

<script setup>
  import { computed } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { eventTitle } from '@/config/eventTypes'
  import { formatEventDates } from '@/utils/eventDates'

  defineProps({
    item: { type: Object, required: true },
  })

  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
</script>
