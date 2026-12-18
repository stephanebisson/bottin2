<template>
  <v-container class="event-page">
    <v-btn
      class="mb-2"
      prepend-icon="mdi-chevron-left"
      size="small"
      to="/calendar"
      variant="text"
    >
      {{ $i18n('events.title') }}
    </v-btn>

    <div v-if="!event && firebaseStore.eventsLoadingDTO" class="text-center py-8">
      <v-progress-circular color="primary" indeterminate />
    </div>

    <v-alert v-else-if="!event" type="info" variant="tonal">{{ $i18n('events.notFound') }}</v-alert>

    <template v-else>
      <v-card class="mb-4">
        <v-card-text>
          <div class="d-flex flex-wrap align-center ga-2 mb-1">
            <v-chip size="small" variant="tonal">{{ $i18n(`events.type.${event.isKnownType ? event.type : 'unknown'}`) }}</v-chip>
            <v-chip v-if="event.isNoSchool" size="small" variant="tonal">{{ $i18n('events.noSchool') }}</v-chip>
            <v-chip v-if="event.isCancelled" color="error" size="small" variant="tonal">{{ $i18n('events.cancelled') }}</v-chip>
          </div>

          <h1 class="text-headline-small" :class="{ 'text-decoration-line-through': event.isCancelled }">
            {{ eventTitle(event, $i18n) }}
          </h1>

          <div class="text-title-medium text-medium-emphasis text-capitalize-first mb-4">
            {{ formatEventDates(event, locale) }}
          </div>

          <v-alert
            v-if="!event.isKnownType"
            class="mb-4"
            density="compact"
            type="info"
            variant="tonal"
          >
            {{ $i18n('events.readOnly') }}
          </v-alert>

          <div v-if="event.description" class="text-body-medium description mb-4">{{ event.description }}</div>

          <component :is="detail" v-if="detail" :event="event" />

          <v-btn
            v-if="event.type === 'library'"
            class="mt-3"
            prepend-icon="mdi-bookshelf"
            size="small"
            to="/calendar/library"
            variant="tonal"
          >
            {{ $i18n('events.library.scheduleLink') }}
          </v-btn>
        </v-card-text>

        <v-card-actions v-if="actions.canEdit(event) || actions.canDelete(event)" class="flex-wrap">
          <template v-if="actions.canEdit(event)">
            <v-btn prepend-icon="mdi-pencil" @click="formOpen = true">{{ $i18n('events.edit') }}</v-btn>

            <v-btn :loading="saving" @click="toggleCancelled">
              {{ event.isCancelled ? $i18n('events.restore') : $i18n('events.cancelEvent') }}
            </v-btn>
          </template>

          <v-spacer />

          <v-btn
            v-if="actions.canDelete(event)"
            color="error"
            prepend-icon="mdi-delete-outline"
            @click="deleteOpen = true"
          >
            {{ $i18n('common.delete') }}
          </v-btn>
        </v-card-actions>
      </v-card>

      <div class="text-title-small text-medium-emphasis mb-1">{{ $i18n('events.history.title') }}</div>

      <v-card>
        <v-card-text>
          <EventHistory :entries="history" :event="event" />
        </v-card-text>
      </v-card>

      <v-dialog v-model="formOpen" max-width="600" persistent scrollable>
        <EventFormDialog v-if="formOpen" :event="event" @close="formOpen = false" @saved="onSaved" />
      </v-dialog>

      <v-dialog v-model="deleteOpen" max-width="420">
        <v-card>
          <v-card-title>{{ $i18n('events.deleteTitle') }}</v-card-title>
          <v-card-text>{{ $i18n('events.deleteConfirm') }}</v-card-text>

          <v-card-text v-if="series.length > 1" class="pt-0">{{ $i18n('events.deleteSeriesHint', series.length) }}</v-card-text>

          <v-card-actions class="flex-wrap">
            <v-spacer />
            <v-btn @click="deleteOpen = false">{{ $i18n('common.cancel') }}</v-btn>

            <v-btn color="error" :loading="saving" variant="flat" @click="remove(false)">
              {{ series.length > 1 ? $i18n('events.deleteThisOne') : $i18n('common.delete') }}
            </v-btn>

            <v-btn
              v-if="series.length > 1"
              color="error"
              :loading="saving"
              variant="flat"
              @click="remove(true)"
            >
              {{ $i18n('events.deleteSeries', series.length) }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>
    </template>
  </v-container>
</template>

<script setup>
  import { computed, onMounted, ref, watch } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useRoute, useRouter } from 'vue-router'
  import { typeComponent } from '@/components/events/eventTypeComponents'
  import { useEventActions } from '@/composables/useEventActions'
  import { useTranslate } from '@/composables/useTranslate'
  import { eventTitle } from '@/config/eventTypes'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { formatEventDates } from '@/utils/eventDates'

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const route = useRoute()
  const router = useRouter()
  const firebaseStore = useFirebaseDataStore()
  const actions = useEventActions()

  const event = computed(() => firebaseStore.eventsDTO.find(e => e.id === route.params.id) ?? null)
  const detail = computed(() => event.value && typeComponent(event.value.type, 'detail'))

  // The history is read here, like the admin log pages read /actionLogs
  const history = ref([])
  async function loadHistory () {
    try {
      history.value = await firebaseStore.eventRepository.getHistory(route.params.id)
    } catch {
      history.value = []
    }
  }

  onMounted(async () => {
    // Students give the children's names, for attendance and the history; classes and staff, the audience
    await Promise.all([
      firebaseStore.loadEventsDTO(),
      firebaseStore.loadStudentsDTO(),
      firebaseStore.loadClasses(),
      firebaseStore.loadStaffDTO(),
    ]).catch(() => {})
  })

  // Reloaded with the event: the history trigger writes right after each change
  watch(() => event.value?.updatedAt, () => setTimeout(loadHistory, 1500))
  onMounted(loadHistory)

  const formOpen = ref(false)
  const deleteOpen = ref(false)
  const saving = ref(false)

  function onSaved () {
    formOpen.value = false
  }

  async function toggleCancelled () {
    saving.value = true
    try {
      await actions.save(event.value, event.value.withUpdates({ status: event.value.isCancelled ? 'published' : 'cancelled' }))
    } catch (error) {
      console.error('Error cancelling event:', error)
    } finally {
      saving.value = false
    }
  }

  // The events created with this one, when it was one of several
  const series = computed(() => (event.value ? actions.seriesOf(event.value) : []))

  async function remove (wholeSeries) {
    saving.value = true
    try {
      await (wholeSeries ? actions.removeSeries(event.value) : actions.remove(event.value))
      router.replace('/calendar')
    } catch (error) {
      console.error('Error deleting event:', error)
    } finally {
      saving.value = false
      deleteOpen.value = false
    }
  }
</script>

<style scoped>
.event-page {
  max-width: 800px;
}

.description {
  white-space: pre-line;
}

.text-capitalize-first::first-letter {
  text-transform: uppercase;
}
</style>
