<template>
  <div>
    <div class="text-body-large font-weight-medium">
      {{ $i18n('events.noSchoolOn', formatEventDates(item.event, locale)) }}
    </div>

    <div class="text-body-medium text-medium-emphasis">
      {{ eventTitle(item.event, $i18n) }}
      <template v-if="summary">
        · <component :is="summary" :event="item.event" />
      </template>
    </div>
  </div>
</template>

<script setup>
  import { computed } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { eventTitle } from '@/config/eventTypes'
  import { formatEventDates } from '@/utils/eventDates'
  import { typeComponent } from './eventTypeComponents'

  const props = defineProps({
    item: { type: Object, required: true },
  })

  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const summary = computed(() => typeComponent(props.item.event.type, 'summary'))
</script>
