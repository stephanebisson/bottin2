<template>
  <v-container>
    <div class="d-flex align-center mb-4">
      <h1 class="text-headline-small">{{ $i18n('events.title') }}</h1>
      <v-spacer />

      <v-btn
        v-if="canAdd"
        color="primary"
        prepend-icon="mdi-plus"
        variant="flat"
        @click="add"
      >
        {{ $i18n('events.add') }}
      </v-btn>
    </div>

    <div v-if="firebaseStore.eventsLoadingDTO && firebaseStore.eventsDTO.length === 0" class="text-center py-8">
      <v-progress-circular color="primary" indeterminate />
    </div>

    <v-alert v-else-if="firebaseStore.eventsErrorDTO" :text="firebaseStore.eventsErrorDTO" type="error" />

    <template v-else>
      <!-- For a committee's members and admins: only its slots still missing a parent -->
      <v-chip-group
        v-if="managedTypes.length > 0"
        v-model="filter"
        class="mb-2"
        mandatory
        selected-class="text-primary"
      >
        <v-chip filter value="all" variant="outlined">{{ $i18n('events.filter.all') }}</v-chip>

        <v-chip filter value="open" variant="outlined">
          {{ $i18n('events.filter.open') }}
          <v-badge
            v-if="openEvents.length > 0"
            class="ms-4"
            color="warning"
            :content="openEvents.length"
            inline
          />
        </v-chip>
      </v-chip-group>

      <!-- The weekly specialist classes, quiet and off by default; admins pick a class -->
      <div v-if="timetable.visibleSessions.value.length > 0" class="d-flex flex-wrap align-center ga-4 mb-2">
        <v-switch
          v-model="showTimetable"
          color="primary"
          density="compact"
          hide-details
          :label="$i18n('events.showTimetable')"
        />

        <v-select
          v-if="showTimetable && authStore.isAdmin"
          v-model="timetableClass"
          class="timetable-class"
          density="compact"
          hide-details
          :items="timetableClassOptions"
          variant="outlined"
        />
      </div>

      <!-- Desktop: the month -->
      <v-card v-if="mdAndUp" class="mb-6">
        <div class="d-flex align-center px-2 py-1">
          <v-btn
            :aria-label="$i18n('events.previousMonth')"
            :disabled="shownMonth <= year.first.slice(0, 7)"
            icon="mdi-chevron-left"
            size="small"
            variant="text"
            @click="calendar?.prev()"
          />

          <v-btn
            :aria-label="$i18n('events.nextMonth')"
            :disabled="shownMonth >= year.last.slice(0, 7)"
            icon="mdi-chevron-right"
            size="small"
            variant="text"
            @click="calendar?.next()"
          />

          <div class="text-title-medium text-capitalize ms-2">{{ calendar?.title }}</div>
          <v-spacer />

          <v-btn size="small" variant="text" @click="calendarDay = today">{{ $i18n('events.today') }}</v-btn>
        </div>

        <v-calendar
          ref="calendar"
          v-model="calendarDay"
          class="month"
          :class="{ 'can-add': canAdd }"
          event-name="title"
          :events="calendarEvents"
          :locale="locale"
          :show-month-on-first="false"
          type="month"
          :weekdays="[1, 2, 3, 4, 5, 6, 0]"
          @click:day="addOn"
          @click:event="(_, { event }) => openCalendarItem(event)"
        >
          <!-- Summer: before the first day of school and after the last -->
          <template #day="{ date }">
            <div v-if="isSummer(date)" class="summer" />
          </template>
        </v-calendar>
      </v-card>

      <!-- Phones, and the list under the month on desktop -->
      <div v-if="groups.length === 0" class="text-body-medium text-medium-emphasis">{{ $i18n('events.noEvents') }}</div>

      <div v-for="group in groups" :key="group.month" class="mb-4">
        <div class="text-title-small text-medium-emphasis text-capitalize mb-1">{{ group.label }}</div>

        <v-card>
          <v-list class="py-0">
            <template v-for="item in group.items" :key="item.key">
              <v-list-item
                v-if="item.session"
                class="session-row"
                density="compact"
                :link="authStore.isAdmin"
                @click="authStore.isAdmin && adjust(item.session)"
              >
                <template #prepend>
                  <div class="date-block me-4">
                    <div class="text-title-small">{{ Number(item.session.date.slice(8, 10)) }}</div>
                    <div class="text-label-small">{{ weekday(item.session.date) }}</div>
                  </div>
                </template>

                <v-list-item-title class="text-body-medium">{{ timetable.sessionTitle(item.session) }}</v-list-item-title>
                <v-list-item-subtitle>{{ [timetable.sessionTime(item.session), timetable.sessionTeacher(item.session)].filter(Boolean).join(' · ') }}</v-list-item-subtitle>
              </v-list-item>

              <v-list-item
                v-else
                class="event-row"
                :class="{ 'cancelled': item.event.isCancelled }"
                :to="`/calendar/${item.event.id}`"
              >
                <template #prepend>
                  <div class="date-block me-4">
                    <div class="text-title-large">{{ Number(item.event.startDate.slice(8, 10)) }}</div>
                    <div class="text-label-small text-medium-emphasis">{{ weekday(item.event.startDate) }}</div>
                  </div>
                </template>

                <v-list-item-title class="event-title">{{ eventTitle(item.event, $i18n) }}</v-list-item-title>

                <v-list-item-subtitle v-if="item.event.isMultiDay">{{ formatEventDates(item.event, locale) }}</v-list-item-subtitle>

                <v-list-item-subtitle v-if="typeComponent(item.event.type, 'summary')">
                  <component :is="typeComponent(item.event.type, 'summary')" :event="item.event" :hide-needs="filter === 'open'" />
                </v-list-item-subtitle>

                <!-- Taking a slot right from the list, without opening the event -->
                <div v-if="filter === 'open'" class="mt-2" @click.stop.prevent>
                  <EventNeed
                    v-for="need in openNeeds(item.event)"
                    :key="need.id"
                    :event="item.event"
                    :need="need"
                  />
                </div>

                <template #append>
                  <v-chip v-if="item.event.isCancelled" color="error" size="small" variant="tonal">{{ $i18n('events.cancelled') }}</v-chip>
                  <v-chip v-else-if="item.event.isNoSchool" size="small" variant="tonal">{{ $i18n('events.noSchool') }}</v-chip>
                </template>
              </v-list-item>
            </template>
          </v-list>
        </v-card>
      </div>

      <v-btn
        v-if="pastCount > 0"
        size="small"
        variant="text"
        @click="showPast = !showPast"
      >
        {{ showPast ? $i18n('events.hidePast') : $i18n('events.showPast', pastCount) }}
      </v-btn>
    </template>

    <v-dialog v-model="formOpen" max-width="600" persistent scrollable>
      <EventFormDialog v-if="formOpen" :date="newDate" @close="formOpen = false" @saved="onSaved" />
    </v-dialog>

    <v-dialog v-model="sessionOpen" max-width="520" persistent scrollable>
      <TimetableSessionDialog
        v-if="sessionOpen"
        :session="adjustedSession"
        @close="sessionOpen = false"
        @saved="sessionOpen = false"
      />
    </v-dialog>
  </v-container>
</template>

<script setup>
  import { computed, onMounted, ref, useTemplateRef } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useRouter } from 'vue-router'
  import { useDisplay } from 'vuetify'
  import { typeComponent } from '@/components/events/eventTypeComponents'
  import { useEventActions } from '@/composables/useEventActions'
  import { useEventAudience } from '@/composables/useEventAudience'
  import { useTimetable } from '@/composables/useTimetable'
  import { useTranslate } from '@/composables/useTranslate'
  import { EVENT_TYPES, eventTitle, getEventType, schoolDays } from '@/config/eventTypes'
  import { useAuthStore } from '@/stores/auth'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { formatEventDates, schoolDate } from '@/utils/eventDates'
  import { schoolYearRange } from '@/utils/schoolYear'

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const firebaseStore = useFirebaseDataStore()
  const actions = useEventActions()
  const router = useRouter()
  const { mdAndUp } = useDisplay()
  const authStore = useAuthStore()
  const timetable = useTimetable()
  const { classOptions } = useEventAudience()

  onMounted(() => {
    // Classes and staff name an event's audience; students name each family's children
    Promise.all([
      firebaseStore.loadEventsDTO(),
      firebaseStore.loadClasses(),
      firebaseStore.loadStaffDTO(),
      firebaseStore.loadStudentsDTO(),
      firebaseStore.loadCommitteesDTO(),
      firebaseStore.loadTimetableDTO(),
    ]).catch(() => {})
  })

  // Anyone can add events of the open types; admins also add the admin-only ones
  const canAdd = computed(() => Object.keys(EVENT_TYPES).some(type => actions.canCreateType(type)))
  const formOpen = ref(false)
  // The date of a new event: the day clicked, or none from the Ajouter button
  const newDate = ref('')

  function add () {
    newDate.value = ''
    formOpen.value = true
  }

  // A click on an empty part of a day adds an event that day; a click on an event opens it
  function addOn (nativeEvent, day) {
    if (!canAdd.value || nativeEvent?.target?.closest?.('.v-event')
      || day.date < year.first || day.date > year.last) {
      return
    }
    newDate.value = day.date
    formOpen.value = true
  }

  function onSaved (id) {
    formOpen.value = false
    openEvent(id)
  }

  function openEvent (id) {
    router.push(`/calendar/${id}`)
  }

  const today = schoolDate()
  const showPast = ref(false)
  // The types whose committee the user sits on (all of them for admins)
  const managedTypes = computed(() => Object.keys(EVENT_TYPES).filter(type => actions.manages(type)))
  const filter = ref('all')
  const openNeeds = event => event.needsList.filter(need => need.filled < need.quantity)
  const openEvents = computed(() => firebaseStore.eventsDTO.filter(event => managedTypes.value.includes(event.type)
    && !event.isCancelled
    && event.endDate >= today
    && openNeeds(event).length > 0))

  // What the calendar shows: every event the user may see, or the open slots
  const shownEvents = computed(() => (filter.value === 'open' ? openEvents.value : firebaseStore.eventsDTO.filter(event => actions.isVisible(event))))

  const pastCount = computed(() => shownEvents.value.filter(e => e.endDate < today).length)

  // The weekly specialist classes, off by default; parents see their children's classes, admins pick one or all
  const showTimetable = ref(false)
  const ALL_CLASSES = 'all'
  const timetableClass = ref(ALL_CLASSES)
  const timetableClassOptions = computed(() => [
    { value: ALL_CLASSES, title: $i18n('timetable.allClasses') },
    ...classOptions.value.map(option => ({ value: option.value, title: option.label })),
  ])
  const shownSessions = computed(() => (showTimetable.value
    ? timetable.visibleSessions.value.filter(session => timetableClass.value === ALL_CLASSES || session.classLetter === timetableClass.value)
    : []))

  // Admins adjust one week of a session: cancelled, postponed or moved
  const sessionOpen = ref(false)
  const adjustedSession = ref(null)
  function adjust (session) {
    adjustedSession.value = session
    sessionOpen.value = true
  }

  function openCalendarItem (item) {
    if (item.session) {
      if (authStore.isAdmin) {
        adjust(item.session)
      }
      return
    }
    openEvent(item.eventId)
  }

  // Events and sessions by month, each by date; sessions after the day's events
  const groups = computed(() => {
    const items = [
      ...shownEvents.value.map(event => ({ key: event.id, date: event.startDate, endDate: event.endDate, event })),
      ...shownSessions.value.map(session => ({
        key: `${session.slot.id}-${session.adjustedFrom ?? session.date}`,
        date: session.date,
        endDate: session.date,
        session,
      })),
    ].toSorted((a, b) => a.date.localeCompare(b.date) || Number(!!a.session) - Number(!!b.session)
      || (a.session?.startTime ?? '').localeCompare(b.session?.startTime ?? ''))
    const byMonth = new Map()
    for (const item of items) {
      if (!showPast.value && item.endDate < today) {
        continue
      }
      const month = item.date.slice(0, 7)
      if (!byMonth.has(month)) {
        byMonth.set(month, [])
      }
      byMonth.get(month).push(item)
    }
    const format = new Intl.DateTimeFormat(locale.value === 'fr' ? 'fr-CA' : 'en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    return [...byMonth.entries()].map(([month, monthItems]) => ({
      month,
      label: format.format(new Date(`${month}-01T00:00:00Z`)),
      items: monthItems,
    }))
  })

  function weekday (date) {
    return new Intl.DateTimeFormat(locale.value === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'short', timeZone: 'UTC' })
      .format(new Date(`${date}T00:00:00Z`))
  }

  const calendar = useTemplateRef('calendar')
  const calendarDay = ref(today)

  // The month stays within the current school year, the only one the calendar holds
  const year = schoolYearRange()
  const shownMonth = computed(() => {
    const day = calendarDay.value
    return (typeof day === 'string' ? day : new Intl.DateTimeFormat('en-CA').format(day)).slice(0, 7)
  })

  // Summer days, shaded, once admins have set the first and last day of school
  const firstAndLast = computed(() => schoolDays(firebaseStore.eventsDTO))
  function isSummer (date) {
    const { first, last } = firstAndLast.value
    return (!!first && date < first) || (!!last && date > last)
  }

  // Each type its colour, so weekly library slots don't drown out the rest; cancelled ones grey
  function eventColor (event) {
    if (event.isCancelled) {
      return 'grey'
    }
    return event.isNoSchool ? 'secondary' : (getEventType(event.type)?.color ?? 'primary')
  }

  // All-day events by date, so the day never shifts with the time zone
  const calendarEvents = computed(() => [
    ...shownEvents.value.map(event => ({
      title: eventTitle(event, $i18n),
      start: event.startDate,
      end: event.endDate,
      color: eventColor(event),
      eventId: event.id,
    })),
    // Quiet: grey, after the day's events
    ...shownSessions.value.map(session => ({
      title: timetable.sessionTitle(session),
      start: session.date,
      end: session.date,
      color: 'grey-lighten-2',
      session,
    })),
  ])
</script>

<style scoped>
.date-block {
  width: 40px;
  text-align: center;
  line-height: 1.1;
}

/* Every day has the same height, whatever its events: room for the date and three events, the rest cut off */
.month :deep(.v-calendar-weekly__day) {
  position: relative;
}

.summer {
  position: absolute;
  inset: 0;
  background: rgba(var(--v-theme-on-surface), 0.05);
  pointer-events: none;
}

.month.can-add :deep(.v-calendar-weekly__day) {
  cursor: pointer;
}

.month.can-add :deep(.v-calendar-weekly__day:hover) {
  background: rgba(var(--v-theme-primary), 0.05);
}

.month :deep(.v-calendar-weekly__week) {
  flex: none;
  height: 100px;
}

/* Long titles and date ranges wrap instead of being cut off on phones */
.event-row :deep(.v-list-item-title),
.event-row :deep(.v-list-item-subtitle) {
  white-space: normal;
  -webkit-line-clamp: unset;
}

.timetable-class {
  max-width: 320px;
}

.session-row {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.cancelled .event-title {
  text-decoration: line-through;
}
</style>
