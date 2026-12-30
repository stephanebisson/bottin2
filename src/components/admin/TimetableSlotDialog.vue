<template>
  <v-card ref="card">
    <v-card-title>{{ timetableSlot ? $i18n('timetable.form.editTitle') : $i18n('timetable.form.newTitle') }}</v-card-title>

    <v-card-text>
      <v-select
        v-model="draft.subject"
        class="mb-2"
        density="compact"
        :items="subjectOptions"
        :label="$i18n('timetable.field.subject')"
        variant="outlined"
      />

      <div class="d-flex flex-wrap ga-2">
        <v-select
          v-model="draft.weekday"
          class="weekday"
          density="compact"
          :items="weekdayOptions"
          :label="$i18n('timetable.field.weekday')"
          variant="outlined"
        />

        <v-text-field
          v-model="draft.startTime"
          class="time"
          density="compact"
          :label="$i18n('timetable.field.startTime')"
          step="300"
          type="time"
          variant="outlined"
        />

        <v-text-field
          v-model="draft.endTime"
          class="time"
          density="compact"
          :label="$i18n('timetable.field.endTime')"
          step="300"
          type="time"
          variant="outlined"
        />
      </div>

      <!-- Picked in the order they take turns -->
      <v-select
        v-model="draft.classes"
        chips
        class="mb-2"
        closable-chips
        density="compact"
        :hint="$i18n('timetable.form.classesHint')"
        item-title="label"
        :items="classOptions"
        :label="$i18n('timetable.field.classes')"
        multiple
        persistent-hint
        variant="outlined"
      />

      <v-autocomplete
        v-model="draft.teacher"
        autocomplete="off"
        class="mt-2"
        clearable
        density="compact"
        :items="teacherOptions"
        :label="$i18n('timetable.field.teacher')"
        variant="outlined"
      />

      <!-- Weeks changed from the calendar; put back as usual from here -->
      <template v-if="adjustmentList.length > 0">
        <div class="text-title-small mb-1">{{ $i18n('timetable.form.adjustments') }}</div>

        <v-list class="py-0" density="compact">
          <v-list-item
            v-for="adjustment in adjustmentList"
            :key="adjustment.date"
            class="px-0"
            :subtitle="adjustment.detail"
            :title="adjustment.label"
          >
            <template #append>
              <v-btn
                :aria-label="$i18n('timetable.adjust.usual')"
                icon="mdi-undo"
                size="small"
                :title="$i18n('timetable.adjust.usual')"
                variant="text"
                @click="delete draft.adjustments[adjustment.date]"
              />
            </template>
          </v-list-item>
        </v-list>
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
      <v-btn
        v-if="timetableSlot"
        color="error"
        :disabled="saving"
        :variant="confirmingDelete ? 'flat' : 'text'"
        @click="remove"
      >
        {{ confirmingDelete ? $i18n('timetable.form.confirmDelete') : $i18n('timetable.form.delete') }}
      </v-btn>

      <v-spacer />

      <v-btn :disabled="saving" @click="emit('close')">{{ $i18n('common.cancel') }}</v-btn>

      <v-btn color="primary" :loading="saving" variant="flat" @click="save">{{ $i18n('common.save') }}</v-btn>
    </v-card-actions>
  </v-card>
</template>

<script setup>
  import { computed, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useEventActions } from '@/composables/useEventActions'
  import { useEventAudience } from '@/composables/useEventAudience'
  import { useTranslate } from '@/composables/useTranslate'
  import { SCHOOL_WEEKDAYS, SUBJECTS } from '@/config/timetable'
  import { TimetableSlotDTO } from '@/dto/TimetableSlotDTO'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { formatEventDate, formatTimeRange } from '@/utils/eventDates'
  import { getCurrentSchoolYear } from '@/utils/schoolYear'

  const props = defineProps({
    // The slot edited, or none for a new one
    timetableSlot: { type: Object, default: null },
    // Where a new slot starts: { weekday, startTime, endTime, classes, subject }
    start: { type: Object, default: () => ({}) },
  })

  const emit = defineEmits(['close', 'saved'])

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const firebaseStore = useFirebaseDataStore()
  const { actor } = useEventActions()
  const { classOptions } = useEventAudience()

  const draft = reactive({
    subject: props.timetableSlot?.subject ?? props.start.subject ?? null,
    weekday: props.timetableSlot?.weekday ?? props.start.weekday ?? null,
    startTime: props.timetableSlot?.startTime ?? props.start.startTime ?? '',
    endTime: props.timetableSlot?.endTime ?? props.start.endTime ?? '',
    classes: [...(props.timetableSlot?.classes ?? props.start.classes ?? [])],
    teacher: props.timetableSlot?.teacher ?? null,
    adjustments: { ...props.timetableSlot?.adjustments },
  })

  const subjectOptions = computed(() => SUBJECTS.map(subject => ({ value: subject.key, title: $i18n(`timetable.subject.${subject.key}`) })))

  // Monday to Friday, named in the interface language (2023-01-01 was a Sunday)
  const weekdayOptions = computed(() => SCHOOL_WEEKDAYS.map(weekday => ({
    value: weekday,
    title: new Intl.DateTimeFormat(locale.value === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'long', timeZone: 'UTC' })
      .format(new Date(Date.UTC(2023, 0, 1 + weekday))),
  })))

  const teacherOptions = computed(() => firebaseStore.staffDTO
    .filter(member => member.group === 'EF')
    .map(member => ({ value: member.id, title: member.fullName }))
    .toSorted((a, b) => a.title.localeCompare(b.title)))

  const adjustmentList = computed(() => Object.entries(draft.adjustments)
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([date, adjustment]) => ({
      date,
      label: `${formatEventDate(date, locale.value)} · ${$i18n(`timetable.adjust.${adjustment.kind}`)}`,
      detail: adjustment.kind === 'moved'
        ? [adjustment.date && formatEventDate(adjustment.date, locale.value),
           formatTimeRange(adjustment.startTime, adjustment.endTime, locale.value)].filter(Boolean).join(', ')
        : '',
    })))

  const errors = ref([])
  const saving = ref(false)
  const confirmingDelete = ref(false)

  function build () {
    const fields = {
      subject: draft.subject,
      weekday: draft.weekday,
      startTime: draft.startTime,
      endTime: draft.endTime,
      classes: draft.classes,
      teacher: draft.teacher || null,
      adjustments: draft.adjustments,
    }
    return props.timetableSlot ? props.timetableSlot.withUpdates(fields) : new TimetableSlotDTO({ ...fields, schoolYear: getCurrentSchoolYear() })
  }

  async function save () {
    const slot = build()
    errors.value = slot.getValidationErrors()
    if (errors.value.length > 0) {
      return
    }
    saving.value = true
    try {
      const repository = firebaseStore.timetableRepository
      await (props.timetableSlot ? repository.update(props.timetableSlot, slot, actor()) : repository.create(slot, actor()))
      await firebaseStore.refreshTimetableDTO()
      emit('saved')
    } catch (error) {
      console.error('Error saving timetable slot:', error)
      errors.value = ['timetable.error.save']
    } finally {
      saving.value = false
    }
  }

  // A first click asks, the second deletes
  async function remove () {
    if (!confirmingDelete.value) {
      confirmingDelete.value = true
      return
    }
    saving.value = true
    try {
      await firebaseStore.timetableRepository.delete(props.timetableSlot.id)
      await firebaseStore.refreshTimetableDTO()
      emit('saved')
    } catch (error) {
      console.error('Error deleting timetable slot:', error)
      errors.value = ['timetable.error.save']
    } finally {
      saving.value = false
    }
  }

  // Esc does what Annuler does, except to close an open list or while saving
  const card = useTemplateRef('card')
  function cancelOnEscape (keyEvent) {
    if (keyEvent.key !== 'Escape' || saving.value || card.value?.$el?.querySelector('[aria-expanded="true"]')) {
      return
    }
    emit('close')
  }
  onMounted(() => window.addEventListener('keydown', cancelOnEscape))
  onBeforeUnmount(() => window.removeEventListener('keydown', cancelOnEscape))
</script>

<style scoped>
.weekday {
  flex: 1 1 160px;
}

.time {
  flex: 0 1 130px;
}
</style>
