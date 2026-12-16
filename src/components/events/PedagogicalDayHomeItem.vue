<template>
  <!-- The daycare sign-up and, for each child with no answer yet, where they are going -->
  <div>
    <div class="text-body-large font-weight-medium">
      {{ eventTitle(item.event, $i18n) }} · {{ formatEventDates(item.event, locale) }}
    </div>

    <div class="text-body-medium text-medium-emphasis mb-2">
      <PedagogicalDaySummary :event="item.event" />
    </div>

    <DaycareSignupLine class="mb-2" :event="item.event" hide-closed />

    <EventAttendancePicker
      v-for="child in unansweredChildren"
      :key="child.id"
      :child="child"
      :event="item.event"
    />
  </div>
</template>

<script setup>
  import { computed } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useEventActions } from '@/composables/useEventActions'
  import { eventTitle } from '@/config/eventTypes'
  import { formatEventDates } from '@/utils/eventDates'

  const props = defineProps({
    item: { type: Object, required: true },
  })

  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const { myChildren } = useEventActions()

  const unansweredChildren = computed(() =>
    myChildren.value.filter(child => props.item.props.unansweredChildIds.includes(child.id)))
</script>
