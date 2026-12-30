<template>
  <!-- One week of a timetable slot, adjusted by admins: as usual, cancelled, postponed or moved -->
  <v-card ref="card">
    <v-card-title class="text-wrap">{{ sessionTitle(session) }}</v-card-title>

    <v-card-subtitle class="text-wrap">
      {{ [formatEventDate(usualDate, locale), formatTimeRange(session.slot.startTime, session.slot.endTime, locale), sessionTeacher(session)].filter(Boolean).join(' · ') }}
    </v-card-subtitle>

    <v-card-text>
      <div class="text-title-small mb-1">{{ $i18n('timetable.adjust.title') }}</div>

      <v-radio-group v-model="kind" density="compact" hide-details>
        <v-radio :label="$i18n('timetable.adjust.usual')" value="usual" />

        <v-radio v-for="option in kinds" :key="option" :value="option">
          <template #label>
            <div>
              <div>{{ $i18n(`timetable.adjust.${option}`) }}</div>
              <div class="text-body-small text-medium-emphasis">{{ $i18n(`timetable.adjust.${option}Hint`) }}</div>
            </div>
          </template>
        </v-radio>
      </v-radio-group>

      <div v-if="kind === 'moved'" class="d-flex flex-wrap ga-2 mt-3">
        <v-text-field
          v-model="moved.date"
          class="date"
          density="compact"
          :label="$i18n('timetable.adjust.date')"
          :max="year.last"
          :min="year.first"
          type="date"
          variant="outlined"
        />

        <v-text-field
          v-model="moved.startTime"
          class="time"
          density="compact"
          :label="$i18n('timetable.field.startTime')"
          step="300"
          type="time"
          variant="outlined"
        />

        <v-text-field
          v-model="moved.endTime"
          class="time"
          density="compact"
          :label="$i18n('timetable.field.endTime')"
          step="300"
          type="time"
          variant="outlined"
        />
      </div>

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
  import { computed, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useEventActions } from '@/composables/useEventActions'
  import { useTimetable } from '@/composables/useTimetable'
  import { useTranslate } from '@/composables/useTranslate'
  import { ADJUSTMENT_KINDS } from '@/config/timetable'
  import { isTime } from '@/dto/TimetableSlotDTO'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { formatEventDate, formatTimeRange, isDateString } from '@/utils/eventDates'
  import { schoolYearRange } from '@/utils/schoolYear'

  const props = defineProps({
    // A session from timetableSessions
    session: { type: Object, required: true },
  })

  const emit = defineEmits(['close', 'saved'])

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const firebaseStore = useFirebaseDataStore()
  const { actor } = useEventActions()
  const { sessionTitle, sessionTeacher } = useTimetable()
  const year = schoolYearRange()

  const kinds = ADJUSTMENT_KINDS
  // Adjustments are kept on the week's usual date
  const usualDate = computed(() => props.session.adjustedFrom ?? props.session.date)
  const current = computed(() => props.session.slot.adjustments[usualDate.value] ?? null)

  const kind = ref(current.value?.kind ?? 'usual')
  const moved = reactive({
    date: current.value?.date ?? usualDate.value,
    startTime: current.value?.startTime ?? props.session.slot.startTime,
    endTime: current.value?.endTime ?? props.session.slot.endTime,
  })

  const errors = ref([])
  const saving = ref(false)

  function build () {
    if (kind.value === 'usual') {
      return null
    }
    if (kind.value !== 'moved') {
      return { kind: kind.value }
    }
    return { kind: 'moved', date: moved.date, startTime: moved.startTime, endTime: moved.endTime }
  }

  function validate (adjustment) {
    if (adjustment?.kind !== 'moved') {
      return []
    }
    const list = []
    if (!isDateString(adjustment.date) || adjustment.date < year.first || adjustment.date > year.last) {
      list.push('timetable.error.movedDate')
    }
    if (!isTime(adjustment.startTime) || !isTime(adjustment.endTime)) {
      list.push('timetable.error.times')
    } else if (adjustment.endTime <= adjustment.startTime) {
      list.push('timetable.error.timeOrder')
    }
    return list
  }

  async function save () {
    const adjustment = build()
    errors.value = validate(adjustment)
    if (errors.value.length > 0) {
      return
    }
    saving.value = true
    try {
      await firebaseStore.timetableRepository.setAdjustment(props.session.slot.id, usualDate.value, adjustment, actor())
      await firebaseStore.refreshTimetableDTO()
      emit('saved')
    } catch (error) {
      console.error('Error adjusting timetable session:', error)
      errors.value = ['timetable.error.save']
    } finally {
      saving.value = false
    }
  }

  // Esc does what Annuler does, except while saving
  const card = useTemplateRef('card')
  function cancelOnEscape (keyEvent) {
    if (keyEvent.key !== 'Escape' || saving.value) {
      return
    }
    emit('close')
  }
  onMounted(() => window.addEventListener('keydown', cancelOnEscape))
  onBeforeUnmount(() => window.removeEventListener('keydown', cancelOnEscape))
</script>

<style scoped>
.date {
  flex: 1 1 160px;
}

.time {
  flex: 0 1 130px;
}
</style>
