<template>
  <!-- Who changed what, newest first. Home card items hidden before hiding was removed are private and left out. -->
  <v-list v-if="lines.length > 0" class="py-0" density="compact">
    <v-list-item v-for="line in lines" :key="line.id" class="px-0">
      <v-list-item-title class="text-body-medium text-wrap">{{ line.text }}</v-list-item-title>
      <v-list-item-subtitle>{{ line.when }}</v-list-item-subtitle>
    </v-list-item>
  </v-list>

  <div v-else class="text-body-medium text-medium-emphasis">{{ $i18n('events.history.empty') }}</div>
</template>

<script setup>
  import { computed } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useTranslate } from '@/composables/useTranslate'
  import { fieldLabel } from '@/config/eventTypes'
  import { NOT_GOING } from '@/dto/EventDTO'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { formatEventDate, formatTime, schoolDate, toDate } from '@/utils/eventDates'

  const props = defineProps({
    event: { type: Object, required: true },
    // /events/{id}/history entries, newest first
    entries: { type: Array, required: true },
  })

  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const firebaseStore = useFirebaseDataStore()

  // "Alice Belo : Sortie au Biodôme" for an attendance answer
  function answerText (change) {
    const student = firebaseStore.studentsDTO.find(s => s.id === change.path[2])
    const optionId = change.after?.option ?? null
    let answer = $i18n('events.history.answerRemoved')
    if (optionId === NOT_GOING) {
      answer = $i18n('events.attendance.notGoing')
    } else if (optionId) {
      answer = props.event.attendance.options[optionId]?.label ?? optionId
    }
    return `${student?.fullName ?? $i18n('events.history.aChild')} : ${answer}`
  }

  // A sign-up is recorded whole: needs.n1.commitments.parent_abc
  const isCommitment = change => change.path[0] === 'needs' && change.path[2] === 'commitments' && change.path.length === 4

  // "Léa Tremblay : inscription à « Accompagner au musée »" for a sign-up or a withdrawal
  function commitmentText (change) {
    const need = props.event.needs[change.path[1]]
    const commitment = change.after ?? change.before
    const name = commitment?.who?.name ?? $i18n('events.history.someone')
    const label = need?.label || $i18n('events.needs.defaultLabel')
    return $i18n(change.after ? 'events.history.volunteered' : 'events.history.withdrew', name, label)
  }

  function describe (entry) {
    const who = entry.by?.name || $i18n('events.history.someone')
    if (entry.action === 'created') {
      return $i18n('events.history.created', who)
    }
    const status = (entry.changes ?? []).find(change => change.path.length === 1 && change.path[0] === 'status')
    if (status && entry.changes.length === 1) {
      return $i18n(status.after === 'cancelled' ? 'events.history.cancelled' : 'events.history.restored', who)
    }
    // Sign-ups and withdrawals read on their own: "Léa Tremblay : inscription à « Accompagner au musée »"
    const changes = (entry.changes ?? []).filter(change => change.path[0] !== 'dismissed')
    if (changes.length > 0 && changes.every(change => isCommitment(change))) {
      return changes.map(change => commitmentText(change)).join(', ')
    }
    const parts = new Set()
    for (const change of entry.changes ?? []) {
      if (change.path[0] === 'dismissed') {
        continue
      }
      if (isCommitment(change)) {
        parts.add(commitmentText(change))
        continue
      }
      if (change.path[0] === 'attendance' && change.path[1] === 'responses' && change.path.length >= 3) {
        parts.add(answerText({ ...change, path: change.path.slice(0, 3), after: change.path.length === 3 ? change.after : props.event.attendance.responses[change.path[2]] }))
        continue
      }
      const label = fieldLabel(props.event.type, change.path)
      parts.add(label ? $i18n(label) : change.path.join('.'))
    }
    return parts.size > 0 ? $i18n('events.history.changed', who, [...parts].join(', ')) : null
  }

  const lines = computed(() => props.entries
    .map(entry => {
      const text = describe(entry)
      const at = toDate(entry.at)
      const locale = bananaI18n.locale
      return text && {
        id: entry.id,
        text,
        when: at ? `${formatEventDate(schoolDate(at), locale, { weekday: false })}, ${formatTime(at, locale)}` : '',
      }
    })
    .filter(Boolean))
</script>
