<template>
  <!-- A class's matinées parents, on the dates the teacher announced: one event per date -->
  <div>
    <div class="text-title-small mb-1">{{ $i18n('events.field.class') }}</div>
    <EventClassPicker v-model="form.classLetter" class="mb-4" />

    <div class="text-title-small mb-2">{{ $i18n('events.parentMorning.dates') }}</div>

    <div v-for="(day, index) in form.dates" :key="day.id" class="d-flex align-center ga-2 mb-2">
      <v-text-field
        v-model="day.date"
        class="date"
        density="compact"
        hide-details
        :label="$i18n('events.form.date')"
        :max="year.last"
        :min="year.first"
        type="date"
        variant="outlined"
      />

      <v-btn
        :aria-label="$i18n('common.delete')"
        :disabled="form.dates.length === 1"
        icon="mdi-delete-outline"
        size="small"
        variant="text"
        @click="form.dates.splice(index, 1)"
      />
    </div>

    <v-btn
      class="mb-4"
      prepend-icon="mdi-plus"
      size="small"
      variant="text"
      @click="addDate"
    >
      {{ $i18n('events.parentMorning.addDate') }}
    </v-btn>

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

      <v-text-field
        v-model.number="form.quantity"
        class="quantity"
        density="compact"
        :label="$i18n('events.needs.quantity')"
        min="1"
        type="number"
        variant="outlined"
      />
    </div>

    <v-textarea
      v-model="form.description"
      auto-grow
      autocomplete="bottin-event"
      density="compact"
      :hint="$i18n('events.parentMorning.descriptionHint')"
      :label="$i18n('events.field.description')"
      persistent-hint
      rows="2"
      variant="outlined"
    />
  </div>
</template>

<script setup>
  import { reactive } from 'vue'
  import { activityEvent } from '@/utils/activityEvents'
  import { schoolYearRange } from '@/utils/schoolYear'

  const props = defineProps({
    // The first date, from the day clicked on the calendar
    date: { type: String, default: '' },
  })

  // Dates stay within the current school year, the only one the calendar holds
  const year = schoolYearRange()

  const newDate = () => ({ id: `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, date: '' })

  const form = reactive({
    classLetter: null,
    dates: [{ ...newDate(), date: props.date }],
    startTime: '08:15',
    endTime: '10:30',
    quantity: 2,
    description: '',
  })

  function addDate () {
    form.dates.push(newDate())
  }

  // One event per date, without repeats
  function build () {
    const dates = [...new Set(form.dates.map(day => day.date).filter(Boolean))].toSorted()
    const errors = []
    if (!form.classLetter) {
      errors.push('events.error.class')
    }
    if (dates.length === 0) {
      errors.push('events.error.startDate')
    }
    const events = dates.map(date => activityEvent({
      type: 'parentMorning',
      date,
      audience: { type: 'class', ids: form.classLetter ? [form.classLetter] : [] },
      startTime: form.startTime,
      endTime: form.endTime,
      description: form.description,
      needs: [{ label: '', quantity: form.quantity }],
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
