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
          @click:event="(_, { event }) => openEvent(event.eventId)"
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
            <v-list-item
              v-for="event in group.events"
              :key="event.id"
              class="event-row"
              :class="{ 'cancelled': event.isCancelled }"
              :to="`/calendar/${event.id}`"
            >
              <template #prepend>
                <div class="date-block me-4">
                  <div class="text-title-large">{{ Number(event.startDate.slice(8, 10)) }}</div>
                  <div class="text-label-small text-medium-emphasis">{{ weekday(event.startDate) }}</div>
                </div>
              </template>

              <v-list-item-title class="event-title">{{ eventTitle(event, $i18n) }}</v-list-item-title>

              <v-list-item-subtitle v-if="event.isMultiDay">{{ formatEventDates(event, locale) }}</v-list-item-subtitle>

              <v-list-item-subtitle v-if="typeComponent(event.type, 'summary')">
                <component :is="typeComponent(event.type, 'summary')" :event="event" :hide-needs="filter === 'open'" />
              </v-list-item-subtitle>

              <!-- Taking a slot right from the list, without opening the event -->
              <div v-if="filter === 'open'" class="mt-2" @click.stop.prevent>
                <EventNeed
                  v-for="need in openNeeds(event)"
                  :key="need.id"
                  :event="event"
                  :need="need"
                />
              </div>

              <template #append>
                <v-chip v-if="event.isCancelled" color="error" size="small" variant="tonal">{{ $i18n('events.cancelled') }}</v-chip>
                <v-chip v-else-if="event.isNoSchool" size="small" variant="tonal">{{ $i18n('events.noSchool') }}</v-chip>
              </template>
            </v-list-item>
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
  </v-container>
</template>

<script setup>
  import { computed, onMounted, ref, useTemplateRef } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useRouter } from 'vue-router'
  import { useDisplay } from 'vuetify'
  import { typeComponent } from '@/components/events/eventTypeComponents'
  import { useEventActions } from '@/composables/useEventActions'
  import { useTranslate } from '@/composables/useTranslate'
  import { EVENT_TYPES, eventTitle, getEventType, schoolDays } from '@/config/eventTypes'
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

  onMounted(() => {
    // Classes and staff name an event's audience; students name each family's children
    Promise.all([
      firebaseStore.loadEventsDTO(),
      firebaseStore.loadClasses(),
      firebaseStore.loadStaffDTO(),
      firebaseStore.loadStudentsDTO(),
      firebaseStore.loadCommitteesDTO(),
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

  const groups = computed(() => {
    const byMonth = new Map()
    for (const event of shownEvents.value) {
      if (!showPast.value && event.endDate < today) {
        continue
      }
      const month = event.startDate.slice(0, 7)
      if (!byMonth.has(month)) {
        byMonth.set(month, [])
      }
      byMonth.get(month).push(event)
    }
    const format = new Intl.DateTimeFormat(locale.value === 'fr' ? 'fr-CA' : 'en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    return [...byMonth.entries()].map(([month, events]) => ({
      month,
      label: format.format(new Date(`${month}-01T00:00:00Z`)),
      events,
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
  const calendarEvents = computed(() => shownEvents.value.map(event => ({
    title: eventTitle(event, $i18n),
    start: event.startDate,
    end: event.endDate,
    color: eventColor(event),
    eventId: event.id,
  })))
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

.cancelled .event-title {
  text-decoration: line-through;
}
</style>
