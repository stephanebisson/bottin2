<template>
  <!-- A Wednesday's ateliers, for the whole school: one event each, with its own needs -->
  <div>
    <div class="d-flex flex-wrap ga-2">
      <v-text-field
        v-model="form.date"
        class="date"
        density="compact"
        :label="$i18n('events.form.date')"
        :max="year.last"
        :min="year.first"
        type="date"
        variant="outlined"
      />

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

    <div class="text-title-small mb-2">{{ $i18n('events.workshop.list') }}</div>

    <v-card
      v-for="(workshop, index) in form.workshops"
      :key="workshop.id"
      class="pa-2 mb-2"
      variant="outlined"
    >
      <div class="d-flex align-center ga-2">
        <v-text-field
          v-model="workshop.name"
          autocomplete="bottin-event"
          :autofocus="workshop.id === addedId"
          class="flex-grow-1"
          density="compact"
          hide-details
          :label="$i18n('events.workshop.name')"
          variant="outlined"
        />

        <v-btn
          :aria-label="$i18n('common.delete')"
          icon="mdi-delete-outline"
          size="small"
          variant="text"
          @click="form.workshops.splice(index, 1)"
        />
      </div>

      <v-text-field
        v-model="workshop.location"
        autocomplete="bottin-event"
        class="mt-2"
        density="compact"
        hide-details
        :label="$i18n('events.field.location')"
        variant="outlined"
      />

      <div class="d-flex flex-wrap ga-2 mt-2">
        <v-text-field
          v-model.number="workshop.quantity"
          class="quantity"
          density="compact"
          hide-details
          :label="$i18n('events.needs.quantity')"
          min="0"
          type="number"
          variant="outlined"
        />

        <v-text-field
          v-model="workshop.needLabel"
          autocomplete="bottin-event"
          class="flex-grow-1"
          density="compact"
          hide-details
          :label="$i18n('events.needs.label')"
          variant="outlined"
        />
      </div>
    </v-card>

    <v-btn
      prepend-icon="mdi-plus"
      size="small"
      variant="text"
      @click="addWorkshop"
    >
      {{ $i18n('events.workshop.add') }}
    </v-btn>
  </div>
</template>

<script setup>
  import { reactive, ref } from 'vue'
  import { activityEvent } from '@/utils/activityEvents'
  import { nextWeekday, schoolDate } from '@/utils/eventDates'
  import { schoolYearRange } from '@/utils/schoolYear'

  const props = defineProps({
    // The first date, from the day clicked on the calendar
    date: { type: String, default: '' },
  })

  // Dates stay within the current school year, the only one the calendar holds
  const year = schoolYearRange()

  const WEDNESDAY = 3

  const addedId = ref(null)
  const newWorkshop = () => ({ id: `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name: '', location: '', quantity: 1, needLabel: '' })

  const form = reactive({
    date: props.date || nextWeekday(schoolDate(), WEDNESDAY),
    startTime: '13:30',
    endTime: '14:30',
    workshops: [newWorkshop()],
  })

  function addWorkshop () {
    const workshop = newWorkshop()
    addedId.value = workshop.id
    form.workshops.push(workshop)
  }

  // One event per named atelier; one with no parent wanted has no need
  function build () {
    const named = form.workshops.filter(workshop => workshop.name.trim())
    const errors = named.length === 0 ? ['events.error.workshops'] : []
    const events = named.map(workshop => activityEvent({
      type: 'workshop',
      title: workshop.name.trim(),
      date: form.date,
      audience: { type: 'all', ids: [] },
      startTime: form.startTime,
      endTime: form.endTime,
      location: workshop.location,
      needs: Number(workshop.quantity) > 0 ? [{ label: workshop.needLabel, quantity: workshop.quantity }] : [],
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
