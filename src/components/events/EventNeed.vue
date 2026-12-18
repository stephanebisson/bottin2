<template>
  <!-- One need of an event: what, when, how full, who signed up, and joining or leaving it -->
  <div class="d-flex flex-wrap align-center ga-2">
    <div class="flex-grow-1 need-text">
      <div class="text-body-medium">
        {{ need.label || $i18n('events.needs.defaultLabel') }}
        <span v-if="need.startTime" class="text-medium-emphasis">· {{ formatTimeRange(need.startTime, need.endTime, locale) }}</span>
      </div>

      <div class="text-body-small text-medium-emphasis">
        {{ $i18n('events.needs.fill', need.filled, need.quantity) }}
        <template v-if="showNames && names">· {{ names }}</template>
      </div>
    </div>

    <v-btn
      v-if="mine"
      :loading="saving"
      size="small"
      variant="outlined"
      @click="toggle"
    >
      {{ $i18n('events.needs.withdraw') }}
    </v-btn>

    <v-btn
      v-else-if="canJoin"
      color="primary"
      :loading="saving"
      size="small"
      variant="flat"
      @click="toggle"
    >
      {{ $i18n('events.needs.volunteer') }}
    </v-btn>
  </div>
</template>

<script setup>
  import { computed, ref } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { useEventActions } from '@/composables/useEventActions'
  import { formatTimeRange, schoolDate } from '@/utils/eventDates'

  const props = defineProps({
    event: { type: Object, required: true },
    need: { type: Object, required: true },
    // The names of those who signed up
    showNames: { type: Boolean, default: false },
  })

  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale)
  const actions = useEventActions()
  const saving = ref(false)

  const mine = computed(() => !!actions.dismissKey.value && !!props.need.commitments[actions.dismissKey.value])
  // A full need, a cancelled or past event, or a kind this version doesn't know takes no one new
  const canJoin = computed(() => !!actions.dismissKey.value
    && props.need.kind === 'people'
    && props.need.filled < props.need.quantity
    && !props.event.isCancelled
    && props.event.endDate >= schoolDate())
  const names = computed(() => Object.values(props.need.commitments).map(c => c?.who?.name).filter(Boolean).join(', '))

  async function toggle () {
    saving.value = true
    try {
      await (mine.value ? actions.withdraw(props.event, props.need.id) : actions.volunteer(props.event, props.need.id))
    } catch (error) {
      console.error('Error changing a sign-up:', error)
    } finally {
      saving.value = false
    }
  }
</script>

<style scoped>
.need-text {
  min-width: 160px;
}
</style>
