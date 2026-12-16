<template>
  <div>
    <div class="text-title-small mb-1">{{ $i18n('events.field.daycareStatus') }}</div>

    <v-btn-toggle
      v-model="details.daycare.status"
      class="mb-4"
      color="primary"
      density="compact"
      mandatory
      variant="outlined"
    >
      <v-btn v-for="status in DAYCARE_STATUSES" :key="status" :value="status">
        {{ $i18n(`events.daycareStatus.${status}`) }}
      </v-btn>
    </v-btn-toggle>

    <template v-if="details.daycare.status === 'open'">
      <div class="d-flex flex-wrap ga-2">
        <v-text-field
          v-model="details.daycare.registration.opensAt"
          class="date-time"
          density="compact"
          :label="$i18n('events.registration.opensAt')"
          type="datetime-local"
          variant="outlined"
        />

        <v-text-field
          v-model="details.daycare.registration.closesAt"
          class="date-time"
          density="compact"
          :label="$i18n('events.registration.closesAt')"
          type="datetime-local"
          variant="outlined"
        />
      </div>

      <v-text-field
        v-model="details.daycare.registration.url"
        class="mb-2"
        density="compact"
        :label="$i18n('events.registration.url')"
        placeholder="https://"
        type="url"
        variant="outlined"
      />
    </template>

    <v-text-field
      v-model="details.theme"
      class="mb-2"
      density="compact"
      :label="$i18n('events.field.theme')"
      variant="outlined"
    />

    <v-textarea
      v-model="details.activities"
      auto-grow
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
  </div>
</template>

<script setup>
  import { ref } from 'vue'
  import { DAYCARE_STATUSES } from '@/config/eventTypes'

  // The form's draft: details with dates as datetime-local text, options as [{ id, label }]
  const details = defineModel('details', { type: Object, required: true })
  const options = defineModel('options', { type: Array, required: true })

  // A new id every time, never a removed option's, so an answer can't end up on a different option
  // The option just added takes the focus
  const addedId = ref(null)
  function addOption () {
    addedId.value = `o${Date.now().toString(36)}`
    options.value.push({ id: addedId.value, label: '' })
  }
</script>

<style scoped>
.date-time {
  min-width: 220px;
}
</style>
