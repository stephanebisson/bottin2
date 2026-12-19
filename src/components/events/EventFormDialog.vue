<template>
  <v-card ref="card">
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

      <!-- Types created several at a time have their own form -->
      <component
        :is="createForm"
        v-if="createForm"
        :key="draft.type"
        ref="createFormRef"
        :date="draft.startDate"
      />

      <template v-else>
        <v-text-field
          v-model="draft.title"
          autocomplete="bottin-event"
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
            :max="year.last"
            :min="year.first"
            type="date"
            variant="outlined"
          />

          <v-text-field
            v-if="draft.multiDay"
            v-model="draft.endDate"
            class="date"
            density="compact"
            :label="$i18n('events.form.endDate')"
            :max="year.last"
            :min="draft.startDate || year.first"
            type="date"
            variant="outlined"
          />
        </div>

        <v-checkbox
          v-if="!EVENT_TYPES[draft.type]?.singleDay"
          v-model="draft.multiDay"
          class="mb-2"
          density="compact"
          hide-details
          :label="$i18n('events.form.multiDay')"
        />

        <!-- What is already on those days: a warning, never a block -->
        <v-alert
          v-if="sameDayEvents.length > 0"
          class="mb-2"
          density="compact"
          type="info"
          variant="tonal"
        >
          {{ $i18n('events.form.sameDay', sameDayEvents.length) }}
          <div v-for="other in sameDayEvents" :key="other.id" class="text-body-small">
            {{ eventTitle(other, $i18n) }} · {{ formatEventDates(other, locale) }}
          </div>
        </v-alert>

        <component
          :is="typeForm"
          v-if="typeForm"
          class="mt-2"
          :draft="draft"
        />
      </template>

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
  import { computed, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useEventActions } from '@/composables/useEventActions'
  import { useTranslate } from '@/composables/useTranslate'
  import { EVENT_TYPES, eventTitle } from '@/config/eventTypes'
  import { EventDTO } from '@/dto/EventDTO'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { formatEventDates, toDate, toDateTimeInput } from '@/utils/eventDates'
  import { inCurrentSchoolYear, schoolYearRange } from '@/utils/schoolYear'
  import { typeComponent } from './eventTypeComponents'

  const props = defineProps({
    // The event to edit; none to create one
    event: { type: Object, default: null },
    // A new event's date, from the day clicked on the calendar
    date: { type: String, default: '' },
  })
  const emit = defineEmits(['saved', 'close'])

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const firebaseStore = useFirebaseDataStore()
  const actions = useEventActions()

  const typeOptions = computed(() => Object.keys(EVENT_TYPES)
    .filter(type => actions.canCreateType(type) || type === props.event?.type)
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
      status: daycare.status ?? null,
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
    startDate: props.event?.startDate ?? props.date,
    endDate: props.event?.endDate ?? '',
    multiDay: props.event?.isMultiDay ?? false,
    details: draftDetails(props.event?.details ?? {}),
    options: props.event?.attendanceOptions.map(({ id, label }) => ({ id, label })) ?? [],
    description: props.event?.description ?? '',
    location: props.event?.location ?? '',
    audience: { type: props.event?.audience.type ?? 'all', ids: [...props.event?.audience.ids ?? []] },
    // Sign-ups stay on the event; the form shows only how many each need has
    needs: props.event?.needsList.map(need => ({
      id: need.id,
      label: need.label,
      quantity: need.quantity,
      startTime: need.startTime ?? '',
      endTime: need.endTime ?? '',
      signedUp: need.filled,
    })) ?? [],
  })

  // Other events on any of the chosen days, cancelled ones aside
  const sameDayEvents = computed(() => {
    if (!draft.startDate) {
      return []
    }
    const endDate = draft.multiDay && draft.endDate ? draft.endDate : draft.startDate
    return firebaseStore.eventsDTO.filter(other => other.id !== props.event?.id
      && !other.isCancelled
      && other.startDate <= endDate
      && other.endDate >= draft.startDate)
  })

  // The first and last day of school are a single day
  watch(() => draft.type, type => {
    if (EVENT_TYPES[type]?.singleDay) {
      draft.multiDay = false
    }
  })

  watch(() => draft.startDate, startDate => {
    if (draft.endDate && draft.endDate < startDate) {
      draft.endDate = startDate
    }
  })

  const typeForm = computed(() => typeComponent(draft.type, 'form'))
  const createForm = computed(() => (props.event ? null : typeComponent(draft.type, 'create')))
  const createFormRef = useTemplateRef('createFormRef')
  // Events belong to the current school year, the only one the calendar holds
  const year = schoolYearRange()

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

    const type = EVENT_TYPES[draft.type] ?? {}
    // The draft gives every event the pedagogical day's daycare fields, for its form; other types drop them
    if (draft.type !== 'pedagogicalDay' && !props.event?.details.daycare) {
      delete details.daycare
    }

    const existingOptions = props.event?.attendance.options ?? {}
    const options = Object.fromEntries(draft.options
      .filter(option => option.label.trim())
      .map((option, index) => [option.id, { ...existingOptions[option.id], label: option.label.trim(), order: index + 1 }]))

    // Each need keeps its sign-ups and anything this version doesn't know
    const existingNeeds = props.event?.needs ?? {}
    const needs = Object.fromEntries(draft.needs.map(({ id, label, quantity, startTime, endTime }, index) => [id, {
      ...existingNeeds[id],
      kind: existingNeeds[id]?.kind ?? 'people',
      label: label.trim(),
      quantity: Number(quantity),
      startTime: startTime || '',
      endTime: endTime || '',
      order: index + 1,
      commitments: existingNeeds[id]?.commitments ?? {},
    }]))

    const fields = {
      title: draft.title,
      startDate: draft.startDate,
      endDate: draft.multiDay && draft.endDate ? draft.endDate : draft.startDate,
      // A type without a form section keeps its details as they are
      ...usesTypeForm && { details },
      ...type.attendance && { attendance: { ...props.event?.attendance, options } },
      ...type.audience && {
        description: draft.description,
        location: draft.location,
        audience: { ...props.event?.audience, type: draft.audience.type, ids: draft.audience.type === 'all' ? [] : draft.audience.ids },
        needs,
      },
    }
    return props.event ? props.event.withUpdates(fields) : new EventDTO({ type: draft.type, ...fields })
  }

  // Esc does what Annuler does, wherever the focus is, except to close an open list (the type menu) or while saving
  const card = useTemplateRef('card')
  function cancelOnEscape (keyEvent) {
    if (keyEvent.key !== 'Escape' || saving.value || card.value?.$el?.querySelector('[aria-expanded="true"]')) {
      return
    }
    emit('close')
  }
  onMounted(() => window.addEventListener('keydown', cancelOnEscape))
  onBeforeUnmount(() => window.removeEventListener('keydown', cancelOnEscape))

  // The events of a creation form, all valid or none created
  async function saveMany () {
    const { events, errors: formErrors } = createFormRef.value.build()
    errors.value = [...new Set([
      ...formErrors,
      ...events.flatMap(event => event.getValidationErrors()),
      ...(inCurrentSchoolYear(events) ? [] : ['events.error.schoolYear']),
    ])]
    if (errors.value.length > 0) {
      return
    }
    saving.value = true
    try {
      emit('saved', await actions.createMany(events))
    } catch (error) {
      console.error('Error creating events:', error)
      errors.value = ['events.error.save']
    } finally {
      saving.value = false
    }
  }

  async function save () {
    if (createForm.value) {
      return saveMany()
    }
    const event = buildEvent()
    errors.value = [...event.getValidationErrors(), ...(event.startDate && !inCurrentSchoolYear([event]) ? ['events.error.schoolYear'] : [])]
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
