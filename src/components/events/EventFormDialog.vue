<template>
  <v-card>
    <v-card-title>
      {{ event ? $i18n('events.form.editTitle') : $i18n('events.form.newTitle') }}
    </v-card-title>

    <!-- Which event is being edited, as saved, so a wrong one is plain to see -->
    <v-card-subtitle v-if="event" class="text-wrap">
      {{ eventTitle(event, $i18n) }} · {{ formatEventDates(event, locale) }}
    </v-card-subtitle>

    <v-card-text>
      <!-- The type is chosen once; it decides the rest of the form -->
      <v-select
        v-if="!event"
        v-model="draft.type"
        class="mb-2"
        density="compact"
        :items="typeOptions"
        :label="$i18n('events.form.type')"
        variant="outlined"
      />

      <v-text-field
        v-model="draft.title"
        class="mb-2"
        density="compact"
        :hint="$i18n('events.form.titleHint')"
        :label="$i18n('events.field.title')"
        persistent-hint
        :placeholder="$i18n(`events.type.${draft.type}`)"
        variant="outlined"
      />

      <div class="d-flex flex-wrap align-center ga-2">
        <v-text-field
          v-model="draft.startDate"
          class="date"
          density="compact"
          :label="draft.multiDay ? $i18n('events.form.startDate') : $i18n('events.form.date')"
          type="date"
          variant="outlined"
        />

        <v-text-field
          v-if="draft.multiDay"
          v-model="draft.endDate"
          class="date"
          density="compact"
          :label="$i18n('events.form.endDate')"
          :min="draft.startDate"
          type="date"
          variant="outlined"
        />
      </div>

      <v-checkbox
        v-model="draft.multiDay"
        class="mb-2"
        density="compact"
        hide-details
        :label="$i18n('events.form.multiDay')"
      />

      <component
        :is="typeForm"
        v-if="typeForm"
        v-model:details="draft.details"
        v-model:options="draft.options"
        class="mt-2"
      />

      <v-alert
        v-for="error in errors"
        :key="error"
        class="mt-2"
        density="compact"
        type="error"
        variant="tonal"
      >
        {{ $i18n(error) }}
      </v-alert>
    </v-card-text>

    <v-card-actions>
      <v-spacer />

      <v-btn :disabled="saving" @click="emit('close')">{{ $i18n('common.cancel') }}</v-btn>

      <v-btn color="primary" :loading="saving" variant="flat" @click="save">{{ $i18n('common.save') }}</v-btn>
    </v-card-actions>
  </v-card>
</template>

<script setup>
  import { computed, reactive, ref, watch } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useEventActions } from '@/composables/useEventActions'
  import { useTranslate } from '@/composables/useTranslate'
  import { EVENT_TYPES, eventTitle } from '@/config/eventTypes'
  import { EventDTO } from '@/dto/EventDTO'
  import { useAuthStore } from '@/stores/auth'
  import { formatEventDates, toDate, toDateTimeInput } from '@/utils/eventDates'
  import { typeComponent } from './eventTypeComponents'

  const props = defineProps({
    // The event to edit; none to create one
    event: { type: Object, default: null },
  })
  const emit = defineEmits(['saved', 'close'])

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const authStore = useAuthStore()
  const actions = useEventActions()

  const typeOptions = computed(() => Object.keys(EVENT_TYPES)
    .filter(type => !EVENT_TYPES[type].adminOnly || authStore.isAdmin)
    .map(type => ({ value: type, title: $i18n(`events.type.${type}`) })))

  // A copy to edit: maps and arrays copied, anything else (dates, Timestamps) kept as is
  function copy (value) {
    if (Array.isArray(value)) {
      return value.map(item => copy(item))
    }
    if (value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)]))
    }
    return value
  }

  // The sign-up dates as text for the datetime inputs
  function draftDetails (details) {
    const draft = copy(details)
    const daycare = draft.daycare ?? {}
    const registration = daycare.registration ?? {}
    draft.daycare = {
      ...daycare,
      status: daycare.status ?? 'unknown',
      registration: {
        ...registration,
        opensAt: toDateTimeInput(toDate(registration.opensAt)),
        closesAt: toDateTimeInput(toDate(registration.closesAt)),
        url: registration.url ?? '',
      },
    }
    return draft
  }

  const draft = reactive({
    type: props.event?.type ?? typeOptions.value[0]?.value,
    title: props.event?.title ?? '',
    // A new event has no date until one is picked, so it never lands on today by mistake
    startDate: props.event?.startDate ?? '',
    endDate: props.event?.endDate ?? '',
    multiDay: props.event?.isMultiDay ?? false,
    details: draftDetails(props.event?.details ?? {}),
    options: props.event?.attendanceOptions.map(({ id, label }) => ({ id, label })) ?? [],
  })

  watch(() => draft.startDate, startDate => {
    if (draft.endDate && draft.endDate < startDate) {
      draft.endDate = startDate
    }
  })

  const typeForm = computed(() => typeComponent(draft.type, 'form'))

  const errors = ref([])
  const saving = ref(false)

  function buildEvent () {
    const usesTypeForm = !!typeForm.value
    const details = copy(draft.details)
    const registration = details.daycare?.registration
    if (registration) {
      registration.opensAt = registration.opensAt ? new Date(registration.opensAt) : null
      registration.closesAt = registration.closesAt ? new Date(registration.closesAt) : null
    }

    const existingOptions = props.event?.attendance.options ?? {}
    const options = Object.fromEntries(draft.options
      .filter(option => option.label.trim())
      .map((option, index) => [option.id, { ...existingOptions[option.id], label: option.label.trim(), order: index + 1 }]))

    const fields = {
      title: draft.title,
      startDate: draft.startDate,
      endDate: draft.multiDay && draft.endDate ? draft.endDate : draft.startDate,
      // A type without a form section keeps its details as they are
      ...usesTypeForm && {
        details,
        attendance: { ...props.event?.attendance, options },
      },
    }
    return props.event ? props.event.withUpdates(fields) : new EventDTO({ type: draft.type, ...fields })
  }

  async function save () {
    const event = buildEvent()
    errors.value = event.getValidationErrors()
    if (errors.value.length > 0) {
      return
    }
    saving.value = true
    try {
      const id = props.event ? (await actions.save(props.event, event), props.event.id) : await actions.create(event)
      emit('saved', id)
    } catch (error) {
      console.error('Error saving event:', error)
      errors.value = ['events.error.save']
    } finally {
      saving.value = false
    }
  }
</script>

<style scoped>
.date {
  min-width: 180px;
}
</style>
