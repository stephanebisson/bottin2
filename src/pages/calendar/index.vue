<template>
  <v-container>
    <div class="d-flex align-center mb-4">
      <h1 class="text-headline-small">{{ $i18n('events.title') }}</h1>
      <v-spacer />

      <v-btn
        v-if="hasLibrary"
        class="mr-2"
        prepend-icon="mdi-bookshelf"
        to="/calendar/library"
        variant="tonal"
      >
        {{ $i18n('events.library.scheduleLink') }}
      </v-btn>

      <v-btn
        v-if="canAdd"
        color="primary"
        prepend-icon="mdi-plus"
        variant="flat"
        @click="formOpen = true"
      >
        {{ $i18n('events.add') }}
      </v-btn>
    </div>

    <div v-if="firebaseStore.eventsLoadingDTO && firebaseStore.eventsDTO.length === 0" class="text-center py-8">
      <v-progress-circular color="primary" indeterminate />
    </div>

    <v-alert v-else-if="firebaseStore.eventsErrorDTO" :text="firebaseStore.eventsErrorDTO" type="error" />

    <template v-else>
      <!-- Desktop: the month -->
      <v-card v-if="mdAndUp" class="mb-6">
        <div class="d-flex align-center px-2 py-1">
          <v-btn
            :aria-label="$i18n('events.previousMonth')"
            icon="mdi-chevron-left"
            size="small"
            variant="text"
            @click="calendar?.prev()"
          />

          <v-btn
            :aria-label="$i18n('events.nextMonth')"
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
          event-name="title"
          :events="calendarEvents"
          :locale="locale"
          :show-month-on-first="false"
          type="month"
          :weekdays="[1, 2, 3, 4, 5, 6, 0]"
          @click:event="(_, { event }) => openEvent(event.eventId)"
        />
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
                <component :is="typeComponent(event.type, 'summary')" :event="event" />
              </v-list-item-subtitle>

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
      <EventFormDialog v-if="formOpen" @close="formOpen = false" @saved="onSaved" />
    </v-dialog>
  </v-container>
</template>

<script setup>
  import { computed, onMounted, ref, useTemplateRef } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useRouter } from 'vue-router'
  import { useDisplay } from 'vuetify'
  import { typeComponent } from '@/components/events/eventTypeComponents'
  import { useTranslate } from '@/composables/useTranslate'
  import { EVENT_TYPES, eventTitle, getEventType } from '@/config/eventTypes'
  import { useAuthStore } from '@/stores/auth'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { formatEventDates, schoolDate } from '@/utils/eventDates'

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const firebaseStore = useFirebaseDataStore()
  const authStore = useAuthStore()
  const router = useRouter()
  const { mdAndUp } = useDisplay()

  onMounted(() => {
    // Classes and staff name an event's audience; students name each family's children
    Promise.all([
      firebaseStore.loadEventsDTO(),
      firebaseStore.loadClasses(),
      firebaseStore.loadStaffDTO(),
      firebaseStore.loadStudentsDTO(),
    ]).catch(() => {})
  })

  // Anyone can add events of the open types; admins also add the admin-only ones
  const canAdd = computed(() => authStore.isAdmin || Object.values(EVENT_TYPES).some(type => !type.adminOnly))
  const formOpen = ref(false)

  function onSaved (id) {
    formOpen.value = false
    openEvent(id)
  }

  function openEvent (id) {
    router.push(`/calendar/${id}`)
  }

  const today = schoolDate()
  const showPast = ref(false)
  const pastCount = computed(() => firebaseStore.eventsDTO.filter(e => e.endDate < today).length)

  const groups = computed(() => {
    const byMonth = new Map()
    for (const event of firebaseStore.eventsDTO) {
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

  // The library schedule only once the committee has created slots
  const hasLibrary = computed(() => firebaseStore.eventsDTO.some(event => event.type === 'library'))

  // Each type its colour, so weekly library slots don't drown out the rest; cancelled ones grey
  function eventColor (event) {
    if (event.isCancelled) {
      return 'grey'
    }
    return event.isNoSchool ? 'secondary' : (getEventType(event.type)?.color ?? 'primary')
  }

  // All-day events by date, so the day never shifts with the time zone
  const calendarEvents = computed(() => firebaseStore.eventsDTO.map(event => ({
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
