<template>
  <!-- "À venir": what each event type says is coming for me and my children, most urgent first -->
  <div class="mb-6">
    <div class="d-flex align-center text-title-small text-medium-emphasis mb-2">
      <v-icon class="me-1" :color="ENTITY_STYLES.calendar.color" size="small">{{ ENTITY_STYLES.calendar.icon }}</v-icon>
      {{ $i18n('events.upcoming') }}
      <v-spacer />

      <v-btn
        append-icon="mdi-chevron-right"
        size="small"
        to="/calendar"
        variant="text"
      >
        {{ $i18n('events.viewCalendar') }}
      </v-btn>
    </div>

    <v-card v-if="items.length === 0" class="text-body-medium text-medium-emphasis pa-4">
      {{ $i18n('events.nothingUpcoming') }}
    </v-card>

    <v-card
      v-for="item in items"
      :key="`${item.event.id}-${item.key}`"
      class="upcoming-item mb-2"
      :class="`upcoming-item--${item.priority}`"
    >
      <div class="d-flex align-start pa-3 ga-2">
        <component
          :is="homeItemComponent(item.kind)"
          class="flex-grow-1 upcoming-item-content"
          :item="item"
          role="link"
          @click="openEvent($event, item)"
        />

        <v-btn
          :aria-label="$i18n('events.dismiss')"
          density="comfortable"
          icon="mdi-close"
          size="small"
          :title="$i18n('events.dismiss')"
          variant="text"
          @click="dismiss(item)"
        />
      </div>
    </v-card>
  </div>
</template>

<script setup>
  import { computed } from 'vue'
  import { useRouter } from 'vue-router'
  import { useEventActions } from '@/composables/useEventActions'
  import { ENTITY_STYLES } from '@/config/entities'
  import { collectHomeItems } from '@/config/eventTypes'
  import { useAuthStore } from '@/stores/auth'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { schoolDate } from '@/utils/eventDates'
  import { homeItemComponent } from './eventTypeComponents'

  const firebaseStore = useFirebaseDataStore()
  const authStore = useAuthStore()
  const actions = useEventActions()
  const router = useRouter()

  // Recomputed whenever the calendar reloads, so priorities follow the clock
  const items = computed(() => {
    const now = new Date()
    return collectHomeItems(firebaseStore.eventsDTO, {
      parentId: actions.dismissKey.value,
      uid: authStore.user?.uid ?? null,
      children: actions.myChildren.value,
      committees: actions.myCommittees.value,
      now,
      today: schoolDate(now),
    })
  })

  // A tap on the item opens the event, except on its buttons, links and chips
  function openEvent (domEvent, item) {
    if (domEvent.target.closest('a, button, .v-chip')) {
      return
    }
    router.push(`/calendar/${item.event.id}`)
  }

  async function dismiss (item) {
    try {
      await actions.dismiss(item.event, item.key)
    } catch (error) {
      console.error('Error dismissing home item:', error)
    }
  }
</script>

<style scoped>
.upcoming-item {
  border-inline-start: 4px solid transparent;
}

.upcoming-item--urgent {
  border-inline-start-color: rgb(var(--v-theme-warning));
}

.upcoming-item--action {
  border-inline-start-color: rgb(var(--v-theme-primary));
}

.upcoming-item-content {
  cursor: pointer;
  min-width: 0;
}
</style>
