<template>
  <!-- The library schedule: weeks down, classes across; the library committee fills the empty slots -->
  <v-container>
    <v-btn
      class="mb-2"
      prepend-icon="mdi-chevron-left"
      size="small"
      to="/calendar"
      variant="tonal"
    >
      {{ $i18n('events.title') }}
    </v-btn>

    <h1 class="text-headline-small mb-1">{{ $i18n('events.library.scheduleTitle') }}</h1>

    <p class="text-body-medium text-medium-emphasis mb-4">
      <template v-if="openCount > 0">{{ $i18n('events.library.openCount', openCount) }}</template>
      <template v-else-if="rows.length > 0">{{ $i18n('events.library.allTaken') }}</template>
    </p>

    <div v-if="loading" class="text-center py-8">
      <v-progress-circular color="primary" indeterminate />
    </div>

    <v-alert v-else-if="columns.length === 0" type="info" variant="tonal">
      {{ $i18n('events.library.empty') }}
    </v-alert>

    <template v-else>
      <v-switch
        v-model="showPast"
        color="primary"
        density="compact"
        hide-details
        :label="$i18n('events.library.showPast')"
      />

      <v-card class="schedule">
        <v-table density="compact">
          <thead>
            <tr>
              <th class="week">{{ $i18n('events.library.week') }}</th>

              <th v-for="column in columns" :key="column.value" class="class">
                <div>{{ column.label }}</div>
                <div v-if="column.usual" class="text-body-small text-medium-emphasis">{{ column.usual }}</div>
              </th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="row in rows" :key="row.week">
              <td class="week text-body-small">{{ row.label }}</td>

              <td v-for="column in columns" :key="column.value" class="class">
                <LibrarySlot
                  v-for="event in row.slots[column.value]"
                  :key="event.id"
                  :event="event"
                  :usual-time="column.usualTime"
                />

                <span v-if="!row.slots[column.value]" class="text-disabled">—</span>
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card>
    </template>
  </v-container>
</template>

<script setup>
  import { computed, onMounted, ref } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useEventAudience } from '@/composables/useEventAudience'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { addDays, formatTimeRange, schoolDate, weekdayOf } from '@/utils/eventDates'

  const firebaseStore = useFirebaseDataStore()
  const bananaI18n = useI18n()
  const { classOptions } = useEventAudience()

  const showPast = ref(false)

  onMounted(() => {
    Promise.all([
      firebaseStore.loadEventsDTO(),
      firebaseStore.loadClasses(),
      firebaseStore.loadStaffDTO(),
      firebaseStore.loadStudentsDTO(),
    ]).catch(() => {})
  })

  const loading = computed(() => firebaseStore.eventsLoadingDTO && firebaseStore.eventsDTO.length === 0)

  // The Monday of a date's week
  const mondayOf = date => addDays(date, -((weekdayOf(date) + 6) % 7))

  const libraryEvents = computed(() => firebaseStore.eventsDTO.filter(event => event.type === 'library'))
  const visibleEvents = computed(() => libraryEvents.value.filter(event => showPast.value || mondayOf(event.endDate) >= mondayOf(schoolDate())))

  const locale = computed(() => (bananaI18n.locale === 'fr' ? 'fr-CA' : 'en-CA'))
  const utc = date => new Date(`${date}T00:00:00Z`)

  // The classes with a library slot, in class order, each with its usual slot: "mardi · 10 h 00 à 10 h 45"
  const columns = computed(() => {
    const classes = new Set(libraryEvents.value.flatMap(event => event.audience?.ids ?? []))
    const weekday = new Intl.DateTimeFormat(locale.value, { weekday: 'long', timeZone: 'UTC' })
    return classOptions.value.filter(option => classes.has(option.value)).map(option => {
      const events = visibleEvents.value.filter(event => event.audience?.ids?.includes(option.value))
      const usualTime = mostCommon(events.map(event => slotTime(event)))
      const usualDay = mostCommon(events.map(event => weekday.format(utc(event.startDate))))
      return { ...option, usualTime, usual: [usualDay, usualTime].filter(Boolean).join(' · ') }
    })
  })

  const slotTime = event => (event.details?.startTime ? formatTimeRange(event.details.startTime, event.details.endTime, bananaI18n.locale) : '')

  function mostCommon (values) {
    const counts = new Map()
    for (const value of values) {
      counts.set(value, (counts.get(value) ?? 0) + 1)
    }
    return [...counts.entries()].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? ''
  }

  // "11 janvier", "1er février"
  function weekLabel (week) {
    const label = new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(utc(week))
    return bananaI18n.locale === 'fr' ? label.replace(/^1 /, '1er ') : label
  }

  // One row per week: "Semaine du 11 janvier", and each class's slots that week
  const rows = computed(() => {
    const weeks = new Map()
    for (const event of visibleEvents.value) {
      const week = mondayOf(event.startDate)
      if (!weeks.has(week)) {
        weeks.set(week, {})
      }
      for (const classLetter of event.audience?.ids ?? []) {
        const slots = weeks.get(week)
        slots[classLetter] = [...(slots[classLetter] ?? []), event].toSorted((a, b) => a.startDate.localeCompare(b.startDate))
      }
    }
    return [...weeks.entries()]
      .toSorted(([a], [b]) => a.localeCompare(b))
      .map(([week, slots]) => ({ week, slots, label: weekLabel(week) }))
  })

  // Upcoming slots still without a parent
  const openCount = computed(() => libraryEvents.value.filter(event => !event.isCancelled
    && event.endDate >= schoolDate()
    && event.needsList.some(need => need.filled < need.quantity)).length)
</script>

<style scoped>
.schedule {
  overflow-x: auto;
}

.week {
  white-space: nowrap;
  vertical-align: top;
  padding-top: 10px !important;
}

.class {
  min-width: 130px;
  vertical-align: top;
  padding: 4px !important;
}
</style>
