<template>
  <!-- The daycare sign-up of a pedagogical day: when it opens, or a link and how long is left -->
  <div v-if="state" class="d-flex flex-wrap align-center ga-2">
    <div v-if="state === 'notYetOpen'" class="d-flex align-start ga-2">
      <v-icon size="small">mdi-calendar-clock</v-icon>

      <span class="text-body-medium">
        {{ $i18n('events.registration.opensOn', formatEventDate(schoolDate(opensAt), locale), formatTime(opensAt, locale)) }}
      </span>
    </div>

    <template v-else-if="state === 'open'">
      <v-btn
        append-icon="mdi-open-in-new"
        :color="urgent ? 'warning' : 'primary'"
        :href="registration.url"
        rel="noopener"
        size="small"
        target="_blank"
        variant="flat"
      >
        {{ $i18n('events.registration.signUp') }}
      </v-btn>

      <span class="text-body-medium" :class="{ 'text-warning font-weight-medium': urgent }">
        {{ closesText }}
      </span>
    </template>

    <span v-else class="text-body-medium text-medium-emphasis">
      {{ $i18n('events.registration.closed') }}
    </span>
  </div>
</template>

<script setup>
  import { computed } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useTranslate } from '@/composables/useTranslate'
  import { URGENT_BEFORE_CLOSE } from '@/config/eventTypes'
  import { describeDeadline, formatEventDate, formatTime, schoolDate, toDate } from '@/utils/eventDates'

  const props = defineProps({
    event: { type: Object, required: true },
    // The home card shows nothing once the sign-up has closed
    hideClosed: { type: Boolean, default: false },
  })

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const now = new Date()

  const registration = computed(() => {
    const daycare = props.event.details.daycare ?? {}
    return daycare.status === 'open' ? daycare.registration : null
  })
  const opensAt = computed(() => toDate(registration.value?.opensAt))
  const closesAt = computed(() => toDate(registration.value?.closesAt))

  const state = computed(() => {
    if (!opensAt.value || !closesAt.value) {
      return null
    }
    if (now < opensAt.value) {
      return 'notYetOpen'
    }
    if (now < closesAt.value) {
      return 'open'
    }
    return props.hideClosed ? null : 'closed'
  })

  const urgent = computed(() => state.value === 'open' && closesAt.value - now <= URGENT_BEFORE_CLOSE)

  const closesText = computed(() => {
    const { when, value, time } = describeDeadline(closesAt.value, now, locale.value)
    return $i18n(`events.closes.${when}`, value, time)
  })
</script>
