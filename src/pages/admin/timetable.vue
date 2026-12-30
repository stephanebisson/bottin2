<template>
  <v-container>
    <p class="text-body-medium text-medium-emphasis mb-4">{{ $i18n('timetable.hint') }}</p>

    <v-alert
      v-if="!schoolDaysSet"
      class="mb-4"
      density="compact"
      :text="$i18n('timetable.missingSchoolDays')"
      type="info"
      variant="tonal"
    />

    <!-- A subject's teacher is the staff member with its title -->
    <v-alert
      v-for="subject in subjectsWithoutTeacher"
      :key="subject.key"
      class="mb-4"
      density="compact"
      :text="$i18n('timetable.missingTeacher', $i18n(`timetable.subject.${subject.key}`), subject.staffTitle)"
      type="warning"
      variant="tonal"
    />

    <v-alert v-if="firebaseStore.timetableErrorDTO" class="mb-4" :text="firebaseStore.timetableErrorDTO" type="error" />

    <!-- Any mix of classes and subjects; none picked in a group shows all of it, where overlaps stand out -->
    <div class="filters mb-2">
      <div class="text-label-large text-medium-emphasis">{{ $i18n('timetable.field.classes') }}</div>

      <v-chip-group v-model="shownClasses" column multiple selected-class="text-primary">
        <v-chip
          v-for="option in classOptions"
          :key="option.value"
          filter
          size="small"
          :value="option.value"
          variant="outlined"
        >
          {{ option.label }}
        </v-chip>
      </v-chip-group>

      <div class="text-label-large text-medium-emphasis">{{ $i18n('timetable.field.subject') }}</div>

      <v-chip-group v-model="shownSubjects" column multiple selected-class="text-primary">
        <v-chip
          v-for="subject in SUBJECTS"
          :key="subject.key"
          filter
          size="small"
          :value="subject.key"
          variant="outlined"
        >
          {{ $i18n(`timetable.subject.${subject.key}`) }}
        </v-chip>
      </v-chip-group>
    </div>

    <v-card class="grid-card">
      <div class="grid">
        <div class="grid-head time-col" />
        <div v-for="day in days" :key="day.weekday" class="grid-head text-title-small text-capitalize">{{ day.label }}</div>

        <!-- Hours down the side -->
        <div class="time-col" :style="{ height: `${gridHeight}px` }">
          <div
            v-for="hour in hours"
            :key="hour.time"
            class="hour-label text-label-small text-medium-emphasis"
            :style="{ top: `${hour.top}px` }"
          >
            {{ hour.label }}
          </div>
        </div>

        <div
          v-for="day in days"
          :key="day.weekday"
          class="day-col"
          :style="{ height: `${gridHeight}px` }"
          @click="addAt(day.weekday, $event)"
        >
          <div v-for="hour in hours" :key="hour.time" class="hour-line" :style="{ top: `${hour.top}px` }" />

          <div
            v-for="block in day.blocks"
            :key="block.slot.id"
            class="block"
            :class="[`bg-${block.slot.subjectColor}-lighten-4`, { overlap: block.overlap }]"
            :style="block.style"
            :title="block.tooltip"
            @click.stop="edit(block.slot)"
          >
            <div class="text-label-medium font-weight-bold d-flex align-center ga-1">
              <v-icon v-if="block.overlap" color="warning" size="x-small">mdi-alert</v-icon>
              {{ $i18n(`timetable.subject.${block.slot.subject}`) }}
              <v-icon v-if="block.slot.isRotation" size="x-small" :title="$i18n('timetable.rotation')">mdi-swap-horizontal</v-icon>
            </div>

            <div class="text-label-small">{{ block.time }}</div>

            <div v-if="block.teacher" class="text-label-small class-label">{{ block.teacher }}</div>

            <div v-for="label in block.classLabels" :key="label" class="text-label-small class-label">{{ label }}</div>
          </div>
        </div>
      </div>
    </v-card>

    <v-dialog v-model="formOpen" max-width="560" persistent scrollable>
      <TimetableSlotDialog
        v-if="formOpen"
        :start="newStart"
        :timetable-slot="editedSlot"
        @close="formOpen = false"
        @saved="formOpen = false"
      />
    </v-dialog>
  </v-container>
</template>

<script setup>
  import { computed, onMounted, ref } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import colors from 'vuetify/util/colors'
  import { useEventAudience } from '@/composables/useEventAudience'
  import { useTranslate } from '@/composables/useTranslate'
  import { schoolDays } from '@/config/eventTypes'
  import { GRID_END, GRID_START, SCHOOL_WEEKDAYS, SUBJECTS, subjectTeacher } from '@/config/timetable'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { formatClockTime, formatTimeRange } from '@/utils/eventDates'
  import { minutesOf, overlaps } from '@/utils/timetable'

  definePage({ meta: { titleKey: 'timetable.title' } })

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const firebaseStore = useFirebaseDataStore()
  const { classOptions } = useEventAudience()

  onMounted(() => {
    // Classes, staff and students name each class by its grades and teacher; events give the first and last day of school
    Promise.all([
      firebaseStore.loadTimetableDTO(),
      firebaseStore.loadClasses(),
      firebaseStore.loadStaffDTO(),
      firebaseStore.loadStudentsDTO(),
      firebaseStore.loadEventsDTO(),
    ]).catch(() => {})
  })

  const schoolDaysSet = computed(() => {
    const { first, last } = schoolDays(firebaseStore.eventsDTO)
    return !!first && !!last
  })

  // Once staff has loaded: subjects no staff member's title names
  const subjectsWithoutTeacher = computed(() => (firebaseStore.staffDTO.length === 0
    ? []
    : SUBJECTS.filter(subject => !subjectTeacher(subject.key, firebaseStore.staffDTO))))

  // A slot shows when it has one of the classes and one of the subjects picked; none picked in a group means all
  const shownClasses = ref([])
  const shownSubjects = ref([])
  function isShown (slot) {
    return (shownClasses.value.length === 0 || slot.classes.some(letter => shownClasses.value.includes(letter)))
      && (shownSubjects.value.length === 0 || shownSubjects.value.includes(slot.subject))
  }

  // Pixels per minute of the day
  const SCALE = 1.4
  const gridStart = minutesOf(GRID_START)
  const gridHeight = (minutesOf(GRID_END) - gridStart) * SCALE
  const topOf = time => (minutesOf(time) - gridStart) * SCALE

  const hours = computed(() => {
    const list = []
    for (let minutes = gridStart; minutes < minutesOf(GRID_END); minutes += 60) {
      const time = `${String(minutes / 60).padStart(2, '0')}:00`
      list.push({ time, top: topOf(time), label: formatClockTime(time, locale.value) })
    }
    return list
  })

  const classLabel = letter => classOptions.value.find(option => option.value === letter)?.label ?? ''

  // Two slots at the same time for the same class, or the same subject (one specialist can't be in two places)
  function hasOverlap (slot) {
    return firebaseStore.timetableDTO.some(other => other.id !== slot.id && overlaps(slot, other)
      && (other.subject === slot.subject || other.classes.some(letter => slot.classes.includes(letter))))
  }

  // Each day's blocks, side by side where they overlap: each takes the first free lane
  function layout (slots) {
    const lanes = []
    const placed = slots
      .toSorted((a, b) => a.startTime.localeCompare(b.startTime))
      .map(slot => {
        let lane = lanes.findIndex(end => end <= slot.startTime)
        if (lane === -1) {
          lane = lanes.length
          lanes.push(slot.endTime)
        } else {
          lanes[lane] = slot.endTime
        }
        return { slot, lane }
      })
    const laneCount = Math.max(lanes.length, 1)
    return placed.map(({ slot, lane }) => {
      const classLabels = slot.classes.map(letter => classLabel(letter)).filter(Boolean)
      const time = formatTimeRange(slot.startTime, slot.endTime, locale.value)
      const teacher = subjectTeacher(slot.subject, firebaseStore.staffDTO)?.fullName ?? ''
      return {
        slot,
        teacher,
        overlap: hasOverlap(slot),
        time,
        classLabels,
        tooltip: [$i18n(`timetable.subject.${slot.subject}`), time, teacher, ...classLabels].filter(Boolean).join('\n'),
        style: {
          // The subject's colour, camelCased as Vuetify's palette names it
          borderLeftColor: colors[slot.subjectColor.replace(/-(\w)/g, (_, letter) => letter.toUpperCase())]?.base,
          top: `${topOf(slot.startTime)}px`,
          height: `${Math.max((minutesOf(slot.endTime) - minutesOf(slot.startTime)) * SCALE, 20)}px`,
          left: `calc(${(lane / laneCount) * 100}% + 2px)`,
          width: `calc(${100 / laneCount}% - 4px)`,
        },
      }
    })
  }

  const days = computed(() => {
    const shown = firebaseStore.timetableDTO.filter(slot => isShown(slot))
    const format = new Intl.DateTimeFormat(locale.value === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'long', timeZone: 'UTC' })
    return SCHOOL_WEEKDAYS.map(weekday => ({
      weekday,
      // 2023-01-01 was a Sunday
      label: format.format(new Date(Date.UTC(2023, 0, 1 + weekday))),
      blocks: layout(shown.filter(slot => slot.weekday === weekday)),
    }))
  })

  const formOpen = ref(false)
  const editedSlot = ref(null)
  const newStart = ref({})

  function edit (slot) {
    editedSlot.value = slot
    formOpen.value = true
  }

  // A click on an empty time adds an hour-long class there, at the quarter hour
  function addAt (weekday, clickEvent) {
    const offset = clickEvent.offsetY / SCALE
    const start = gridStart + Math.floor(offset / 15) * 15
    const time = minutes => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
    editedSlot.value = null
    newStart.value = {
      weekday,
      startTime: time(start),
      endTime: time(Math.min(start + 60, minutesOf(GRID_END))),
      // A single class or subject picked starts the new one
      classes: shownClasses.value.length === 1 ? [...shownClasses.value] : [],
      subject: shownSubjects.value.length === 1 ? shownSubjects.value[0] : null,
    }
    formOpen.value = true
  }
</script>

<style scoped>
.filters {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  column-gap: 16px;
}

.grid-card {
  overflow-x: auto;
}

.grid {
  display: grid;
  grid-template-columns: 56px repeat(5, minmax(120px, 1fr));
  min-width: 680px;
}

.grid-head {
  padding: 8px 4px;
  text-align: center;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.time-col {
  position: relative;
}

.hour-label {
  position: absolute;
  right: 6px;
  transform: translateY(-50%);
}

.hour-label:first-child {
  transform: none;
}

.day-col {
  position: relative;
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  cursor: pointer;
}

.day-col:hover {
  background: rgba(var(--v-theme-primary), 0.03);
}

.hour-line {
  position: absolute;
  left: 0;
  right: 0;
  border-top: 1px dashed rgba(var(--v-border-color), var(--v-border-opacity));
  pointer-events: none;
}

.block {
  position: absolute;
  overflow: hidden;
  padding: 2px 6px;
  border-left: 4px solid;
  border-radius: 4px;
  cursor: pointer;
  line-height: 1.25;
}

.block.overlap {
  outline: 2px solid rgb(var(--v-theme-warning));
}

.class-label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
