<template>
  <!-- A class activity on my card: help wanted, my own sign-up, or how my request stands -->
  <div>
    <div class="d-flex flex-wrap align-center ga-2">
      <span class="text-body-large font-weight-medium" :class="{ 'text-decoration-line-through': event.isCancelled }">
        {{ eventTitle(event, $i18n) }} · {{ formatEventDates(event, locale) }}
      </span>

      <v-chip v-if="event.isCancelled" color="error" size="x-small" variant="tonal">{{ $i18n('events.cancelled') }}</v-chip>
    </div>

    <div class="text-body-medium text-medium-emphasis mb-1">
      <ClassActivitySummary :event="event" :hide-needs="role !== 'info'" />
    </div>

    <template v-if="role === 'helpWanted'">
      <div class="text-body-medium font-weight-medium mb-1">{{ $i18n('events.needs.helpWanted') }}</div>

      <EventNeed
        v-for="need in openNeeds"
        :key="need.id"
        class="mb-1"
        :event="event"
        :need="need"
      />
    </template>

    <div v-else-if="role === 'volunteer'" class="text-body-medium">
      {{ $i18n('events.needs.youVolunteer', committed) }}
    </div>

    <div v-else-if="role === 'creator'" class="text-body-medium">
      <div v-for="need in event.needsList" :key="need.id">
        {{ need.label || $i18n('events.needs.defaultLabel') }} :
        {{ need.filled >= need.quantity ? $i18n('events.needs.full', need.filled, need.quantity) : $i18n('events.needs.fill', need.filled, need.quantity) }}
      </div>
    </div>
  </div>
</template>

<script setup>
  import { computed } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useEventActions } from '@/composables/useEventActions'
  import { useTranslate } from '@/composables/useTranslate'
  import { eventTitle } from '@/config/eventTypes'
  import { formatEventDates, formatTimeRange } from '@/utils/eventDates'

  const props = defineProps({
    item: { type: Object, required: true },
  })

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const actions = useEventActions()

  const event = computed(() => props.item.event)
  const role = computed(() => props.item.props.role)
  const openNeeds = computed(() => event.value.needsList.filter(need => need.filled < need.quantity))
  // "Accompagner au musée (9 h à 11 h 30)"
  const committed = computed(() => event.value.committedNeeds(actions.dismissKey.value)
    .map(need => {
      const label = need.label || $i18n('events.needs.defaultLabel')
      return need.startTime ? `${label} (${formatTimeRange(need.startTime, need.endTime, locale.value)})` : label
    })
    .join(', '))
</script>
