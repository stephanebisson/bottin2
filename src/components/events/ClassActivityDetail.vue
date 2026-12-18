<template>
  <div>
    <div class="d-flex flex-column ga-1 mb-4">
      <div v-if="event.details.startTime" class="d-flex align-center ga-2">
        <v-icon size="small">mdi-clock-outline</v-icon>
        <span class="text-body-large">{{ formatTimeRange(event.details.startTime, event.details.endTime, locale) }}</span>
      </div>

      <div v-if="event.location" class="d-flex align-center ga-2">
        <v-icon size="small">mdi-map-marker-outline</v-icon>
        <span class="text-body-large">{{ event.location }}</span>
      </div>

      <div class="d-flex align-center ga-2">
        <v-icon size="small">mdi-account-group-outline</v-icon>
        <span class="text-body-large">{{ audienceLabel(event) }}</span>
      </div>
    </div>

    <div v-if="event.hasNeeds">
      <div class="text-title-small text-medium-emphasis mb-2">{{ $i18n('events.needs.title') }}</div>

      <EventNeed
        v-for="need in event.needsList"
        :key="need.id"
        class="mb-3"
        :event="event"
        :need="need"
        show-names
      />
    </div>
  </div>
</template>

<script setup>
  import { computed } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useEventAudience } from '@/composables/useEventAudience'
  import { formatTimeRange } from '@/utils/eventDates'

  defineProps({
    event: { type: Object, required: true },
  })

  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const { audienceLabel } = useEventAudience()
</script>
