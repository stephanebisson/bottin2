<template>
  <div class="attendance-picker">
    <div class="text-body-medium font-weight-medium">{{ child.fullName }}</div>

    <v-chip-group
      column
      :disabled="saving"
      :model-value="current"
      selected-class="text-primary"
      @update:model-value="answer"
    >
      <v-chip
        v-for="option in event.attendanceOptions"
        :key="option.id"
        filter
        size="small"
        :value="option.id"
        variant="outlined"
      >
        {{ option.label }}
      </v-chip>

      <v-chip
        filter
        size="small"
        :value="NOT_GOING"
        variant="outlined"
      >
        {{ $i18n('events.attendance.notGoing') }}
      </v-chip>
    </v-chip-group>
  </div>
</template>

<script setup>
  import { computed, ref } from 'vue'
  import { useEventActions } from '@/composables/useEventActions'
  import { NOT_GOING } from '@/dto/EventDTO'

  const props = defineProps({
    event: { type: Object, required: true },
    child: { type: Object, required: true },
  })

  const actions = useEventActions()
  const saving = ref(false)

  const current = computed(() => props.event.responseOf(props.child.id))

  // A tap on the chosen answer would unselect it: the answer stays, it can only be changed
  async function answer (option) {
    if (!option || option === current.value) {
      return
    }
    saving.value = true
    try {
      await actions.setResponse(props.event, props.child.id, option)
    } catch (error) {
      console.error('Error saving attendance:', error)
    } finally {
      saving.value = false
    }
  }
</script>

<style scoped>
.attendance-picker + .attendance-picker {
  margin-top: 4px;
}
</style>
