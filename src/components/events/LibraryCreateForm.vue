<template>
  <!-- A class's weekly library slot for a stretch of the year: one event per week, no-school days left out -->
  <div>
    <div class="text-title-small mb-1">{{ $i18n('events.field.class') }}</div>
    <EventClassPicker v-model="form.classLetter" class="mb-4" />

    <div class="d-flex flex-wrap ga-2">
      <v-text-field
        v-model="form.firstDate"
        class="date"
        density="compact"
        :label="$i18n('events.series.firstDate')"
        :max="year.last"
        :min="year.first"
        type="date"
        variant="outlined"
      />

      <v-text-field
        v-model="form.lastDate"
        class="date"
        density="compact"
        :label="$i18n('events.series.lastDate')"
        :max="year.last"
        :min="form.firstDate"
        type="date"
        variant="outlined"
      />
    </div>

    <div class="d-flex flex-wrap ga-2">
      <v-text-field
        v-model="form.startTime"
        class="time"
        density="compact"
        :label="$i18n('events.form.startTime')"
        type="time"
        variant="outlined"
      />

      <v-text-field
        v-model="form.endTime"
        class="time"
        density="compact"
        :label="$i18n('events.form.endTime')"
        type="time"
        variant="outlined"
      />
    </div>

    <div class="d-flex flex-wrap ga-2">
      <v-text-field
        v-model.number="form.quantity"
        class="quantity"
        density="compact"
        :label="$i18n('events.needs.quantity')"
        min="1"
        type="number"
        variant="outlined"
      />

      <v-text-field
        v-model="form.needLabel"
        autocomplete="bottin-event"
        class="flex-grow-1"
        density="compact"
        :label="$i18n('events.needs.label')"
        variant="outlined"
      />
    </div>

    <v-alert v-if="series.dates.length > 0" density="compact" type="info" variant="tonal">
      {{ $i18n('events.series.preview', series.dates.length, weekdayName) }}
      <template v-if="series.skipped.length > 0">
        {{ $i18n('events.series.skipped', series.skipped.length) }}
      </template>
    </v-alert>
  </div>
</template>

<script setup>
  import { computed, reactive } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useTranslate } from '@/composables/useTranslate'
  import { schoolDays } from '@/config/eventTypes'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { activityEvent, isNoSchoolDay } from '@/utils/activityEvents'
  import { schoolDate, weeklyDates } from '@/utils/eventDates'
  import { schoolYearRange } from '@/utils/schoolYear'

  const props = defineProps({
    // The first date, from the day clicked on the calendar
    date: { type: String, default: '' },
  })

  // Dates stay within the current school year, the only one the calendar holds
  const year = schoolYearRange()

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const firebaseStore = useFirebaseDataStore()
  const days = schoolDays(firebaseStore.eventsDTO)

  const form = reactive({
    classLetter: null,
    // The day clicked, else the year's first day of school while still to come; up to its last day
    firstDate: props.date || (days.first && days.first >= schoolDate() ? days.first : ''),
    lastDate: days.last ?? '',
    startTime: '',
    endTime: '',
    quantity: 1,
    needLabel: $i18n('events.library.needLabel'),
  })

  const series = computed(() => weeklyDates(form.firstDate, form.lastDate, date => isNoSchoolDay(firebaseStore.eventsDTO, date)))

  // "mardi", the series' weekday
  const weekdayName = computed(() => (form.firstDate
    ? new Intl.DateTimeFormat(bananaI18n.locale === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'long', timeZone: 'UTC' })
      .format(new Date(`${form.firstDate}T00:00:00Z`))
    : ''))

  // The events to create, and what is missing
  function build () {
    const errors = []
    if (!form.classLetter) {
      errors.push('events.error.class')
    }
    if (series.value.dates.length === 0) {
      errors.push('events.error.seriesDates')
    }
    const events = series.value.dates.map(date => activityEvent({
      type: 'library',
      date,
      audience: { type: 'class', ids: form.classLetter ? [form.classLetter] : [] },
      startTime: form.startTime,
      endTime: form.endTime,
      needs: [{ label: form.needLabel, quantity: form.quantity }],
    }))
    return { events, errors }
  }

  defineExpose({ build })
</script>

<style scoped>
.date {
  min-width: 170px;
}

.time {
  max-width: 160px;
}

.quantity {
  max-width: 90px;
}
</style>
