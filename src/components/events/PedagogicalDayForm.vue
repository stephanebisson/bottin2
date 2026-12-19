<template>
  <div>
    <!-- Nothing chosen until the school says; clicking the chosen one again clears it -->
    <div class="text-title-small mb-1">{{ $i18n('events.field.daycareStatus') }}</div>

    <v-btn-toggle
      v-model="details.daycare.status"
      class="mb-4"
      color="primary"
      density="compact"
      variant="outlined"
    >
      <v-btn v-for="status in DAYCARE_STATUSES" :key="status" :value="status">
        {{ $i18n(`events.daycareStatus.${status}`) }}
      </v-btn>
    </v-btn-toggle>

    <template v-if="details.daycare.status === 'open'">
      <!-- Date and time apart, so the time is plain to see; it starts at a default the admin can change -->
      <div v-for="bound in BOUNDS" :key="bound.field" class="d-flex flex-wrap ga-2">
        <v-text-field
          class="date"
          density="compact"
          :label="$i18n(`events.registration.${bound.field}`)"
          :model-value="datePart(bound.field)"
          type="date"
          variant="outlined"
          @update:model-value="setDate(bound, $event)"
        />

        <v-text-field
          class="time"
          density="compact"
          :label="$i18n('events.registration.time')"
          :model-value="timePart(bound.field)"
          type="time"
          variant="outlined"
          @update:model-value="setTime(bound, $event)"
        />
      </div>

      <v-text-field
        v-model="details.daycare.registration.url"
        autocomplete="bottin-event"
        class="mb-2"
        density="compact"
        :label="$i18n('events.registration.url')"
        placeholder="https://"
        type="url"
        variant="outlined"
      />

      <!-- Theme and activities are the daycare's, so only an open daycare has them -->
      <v-text-field
        v-model="details.theme"
        autocomplete="bottin-event"
        class="mb-2"
        density="compact"
        :label="$i18n('events.field.theme')"
        variant="outlined"
      />

      <v-textarea
        v-model="details.activities"
        auto-grow
        autocomplete="bottin-event"
        class="mb-2"
        density="compact"
        :label="$i18n('events.field.activities')"
        rows="3"
        variant="outlined"
      />

      <div class="text-title-small">{{ $i18n('events.field.attendanceOptions') }}</div>
      <div class="text-body-small text-medium-emphasis mb-2">{{ $i18n('events.attendance.optionsHint') }}</div>

      <div v-for="(option, index) in options" :key="option.id" class="d-flex align-center ga-1 mb-2">
        <v-text-field
          v-model="option.label"
          autocomplete="bottin-event"
          :autofocus="option.id === addedId"
          density="compact"
          hide-details
          :label="$i18n('events.attendance.option', index + 1)"
          variant="outlined"
        />

        <v-btn
          :aria-label="$i18n('common.delete')"
          icon="mdi-delete-outline"
          size="small"
          variant="text"
          @click="options.splice(index, 1)"
        />
      </div>

      <v-btn
        class="mt-2"
        prepend-icon="mdi-plus"
        size="small"
        variant="text"
        @click="addOption"
      >
        {{ $i18n('events.attendance.addOption') }}
      </v-btn>
    </template>
  </div>
</template>

<script setup>
  import { computed, ref } from 'vue'
  import { DAYCARE_STATUSES } from '@/config/eventTypes'

  // The dialog's draft, edited in place: details with dates as datetime-local text, options as [{ id, label }]
  const draft = defineModel('draft', { type: Object, required: true })
  const details = computed(() => draft.value.details)
  const options = computed(() => draft.value.options)

  // Sign-up opens at the start of its day and closes at the end of its day unless the admin says otherwise
  const BOUNDS = [
    { field: 'opensAt', defaultTime: '00:00' },
    { field: 'closesAt', defaultTime: '23:59' },
  ]

  // The draft holds each bound as datetime-local text: "2027-02-05T23:59"
  const datePart = field => details.value.daycare.registration[field]?.slice(0, 10) ?? ''
  const timePart = field => details.value.daycare.registration[field]?.slice(11, 16) ?? ''

  function setDate ({ field, defaultTime }, date) {
    details.value.daycare.registration[field] = date ? `${date}T${timePart(field) || defaultTime}` : ''
  }

  function setTime ({ field, defaultTime }, time) {
    const date = datePart(field)
    if (date) {
      details.value.daycare.registration[field] = `${date}T${time || defaultTime}`
    }
  }

  // A new id every time, never a removed option's, so an answer can't end up on a different option
  // The option just added takes the focus
  const addedId = ref(null)
  function addOption () {
    addedId.value = `o${Date.now().toString(36)}`
    options.value.push({ id: addedId.value, label: '' })
  }
</script>

<style scoped>
.date {
  min-width: 170px;
}

.time {
  max-width: 130px;
}
</style>
