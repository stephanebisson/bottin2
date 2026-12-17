<template>
  <div>
    <div v-if="DAYCARE_STATUSES.includes(daycare.status)" class="d-flex align-center ga-2 mb-3">
      <v-icon :color="daycareColor">mdi-human-male-child</v-icon>
      <span class="text-body-large">{{ $i18n(`events.daycare.${daycare.status}`) }}</span>
    </div>

    <DaycareSignupLine class="mb-4" :event="event" />

    <div v-if="isDaycareOpen(event) && event.details.theme" class="mb-3">
      <div class="text-title-small text-medium-emphasis">{{ $i18n('events.field.theme') }}</div>
      <div class="text-body-large">{{ event.details.theme }}</div>
    </div>

    <div v-if="isDaycareOpen(event) && event.details.activities" class="mb-3">
      <div class="text-title-small text-medium-emphasis">{{ $i18n('events.field.activities') }}</div>
      <div class="text-body-medium activities">{{ event.details.activities }}</div>
    </div>

    <div v-if="isDaycareOpen(event) && event.hasAttendanceOptions && (myChildren.length > 0 || authStore.isAdmin)" class="mt-4">
      <div class="text-title-small text-medium-emphasis mb-1">{{ $i18n('events.attendance.title') }}</div>

      <EventAttendancePicker
        v-for="child in myChildren"
        :key="child.id"
        :child="child"
        :event="event"
      />

      <!-- Admins see how many children go where; who goes is not shown -->
      <div v-if="authStore.isAdmin" class="text-body-medium text-medium-emphasis mt-2">
        {{ counts.map(({ label, count }) => `${label} : ${count}`).join(' · ') }}
      </div>
    </div>
  </div>
</template>

<script setup>
  import { computed } from 'vue'
  import { useEventActions } from '@/composables/useEventActions'
  import { useTranslate } from '@/composables/useTranslate'
  import { DAYCARE_STATUSES, isDaycareOpen } from '@/config/eventTypes'
  import { NOT_GOING } from '@/dto/EventDTO'
  import { useAuthStore } from '@/stores/auth'

  const props = defineProps({
    event: { type: Object, required: true },
  })

  const $i18n = useTranslate()
  const authStore = useAuthStore()
  const { myChildren } = useEventActions()

  const daycare = computed(() => props.event.details.daycare ?? {})
  const daycareColor = computed(() => ({ open: 'success', closed: 'error' })[daycare.value.status] ?? 'grey')

  const counts = computed(() => {
    const answers = Object.values(props.event.attendance.responses).map(r => r?.option)
    return [
      ...props.event.attendanceOptions.map(option => ({ label: option.label, count: answers.filter(a => a === option.id).length })),
      { label: $i18n('events.attendance.notGoing'), count: answers.filter(a => a === NOT_GOING).length },
    ]
  })
</script>

<style scoped>
.activities {
  white-space: pre-line;
}
</style>
