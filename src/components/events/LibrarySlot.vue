<template>
  <!-- One class's library slot in a week: its day and time, who runs it, and taking or leaving it -->
  <div class="slot" :class="{ open: isOpen }">
    <router-link class="text-body-small text-medium-emphasis slot-link" :to="`/calendar/${event.id}`">
      {{ day }}<template v-if="time && time !== usualTime"> · {{ time }}</template>
    </router-link>

    <v-chip
      v-if="event.isCancelled"
      class="mt-1"
      color="error"
      size="x-small"
      variant="tonal"
    >
      {{ $i18n('events.cancelled') }}
    </v-chip>

    <template v-else-if="need">
      <div v-if="names" class="text-body-medium mt-1">{{ names }}</div>
      <div v-else class="text-body-small text-warning mt-1">{{ $i18n('events.library.nobody') }}</div>

      <v-btn
        v-if="mine"
        class="mt-1"
        :loading="saving"
        size="x-small"
        variant="outlined"
        @click="toggle"
      >
        {{ $i18n('events.needs.withdraw') }}
      </v-btn>

      <v-btn
        v-else-if="canJoin"
        class="mt-1"
        color="primary"
        :loading="saving"
        size="x-small"
        variant="flat"
        @click="toggle"
      >
        {{ $i18n('events.library.take') }}
      </v-btn>
    </template>
  </div>
</template>

<script setup>
  import { computed, ref } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useEventActions } from '@/composables/useEventActions'
  import { formatTimeRange, schoolDate } from '@/utils/eventDates'

  const props = defineProps({
    event: { type: Object, required: true },
    // The class's usual time, shown in the column header: the cell shows only a different one
    usualTime: { type: String, default: '' },
  })

  const bananaI18n = useI18n()
  const actions = useEventActions()
  const saving = ref(false)

  // A library slot has one need: the parent running it
  const need = computed(() => props.event.needsList[0] ?? null)
  const day = computed(() => new Intl.DateTimeFormat(bananaI18n.locale === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${props.event.startDate}T00:00:00Z`)))
  const time = computed(() => (props.event.details?.startTime
    ? formatTimeRange(props.event.details.startTime, props.event.details.endTime, bananaI18n.locale)
    : ''))
  const names = computed(() => Object.values(need.value?.commitments ?? {}).map(c => c?.who?.name).filter(Boolean).join(', '))
  const mine = computed(() => !!actions.dismissKey.value && !!need.value?.commitments[actions.dismissKey.value])
  const isPast = computed(() => props.event.endDate < schoolDate())
  const isOpen = computed(() => !!need.value && !props.event.isCancelled && !isPast.value && need.value.filled < need.value.quantity)
  const canJoin = computed(() => !!actions.dismissKey.value && isOpen.value)

  async function toggle () {
    saving.value = true
    try {
      await (mine.value ? actions.withdraw(props.event, need.value.id) : actions.volunteer(props.event, need.value.id))
    } catch (error) {
      console.error('Error changing a library sign-up:', error)
    } finally {
      saving.value = false
    }
  }
</script>

<style scoped>
.slot {
  padding: 6px 8px;
  border-radius: 6px;
  min-height: 100%;
  min-width: 120px;
}

.slot.open {
  background: rgba(var(--v-theme-warning), 0.08);
}

.slot-link {
  text-decoration: none;
}

.slot-link:hover {
  text-decoration: underline;
}
</style>
