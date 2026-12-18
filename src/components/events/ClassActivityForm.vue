<template>
  <div>
    <div class="d-flex flex-wrap ga-2">
      <v-text-field
        v-model="details.startTime"
        class="time"
        density="compact"
        :label="$i18n('events.form.startTime')"
        type="time"
        variant="outlined"
      />

      <v-text-field
        v-model="details.endTime"
        class="time"
        density="compact"
        :label="$i18n('events.form.endTime')"
        type="time"
        variant="outlined"
      />
    </div>

    <v-text-field
      v-model="draft.location"
      class="mb-2"
      density="compact"
      hide-details
      :label="$i18n('events.field.location')"
      variant="outlined"
    />

    <v-textarea
      v-model="draft.description"
      auto-grow
      class="mt-2 mb-2"
      density="compact"
      hide-details
      :label="$i18n('events.field.description')"
      rows="2"
      variant="outlined"
    />

    <div class="text-title-small mt-4 mb-1">{{ $i18n('events.field.audience') }}</div>

    <v-btn-toggle
      v-model="draft.audience.type"
      class="mb-2"
      color="primary"
      density="compact"
      mandatory
      variant="outlined"
      @update:model-value="draft.audience.ids = []"
    >
      <v-btn v-for="type in AUDIENCES" :key="type" :value="type">{{ $i18n(`events.audience.${type}`) }}</v-btn>
    </v-btn-toggle>

    <!-- Classes to tick, each with its grades and teacher so a name alone isn't enough to go by -->
    <div v-if="draft.audience.type === 'class'" class="mb-2">
      <v-checkbox
        v-for="option in classOptions"
        :key="option.value"
        v-model="draft.audience.ids"
        density="compact"
        hide-details
        :value="option.value"
      >
        <template #label>
          <div>
            <div class="text-body-medium">{{ option.title }}</div>
            <div class="text-body-small text-medium-emphasis">{{ [option.levels, option.teacher].filter(Boolean).join(' · ') }}</div>
          </div>
        </template>
      </v-checkbox>
    </div>

    <div class="text-title-small mt-4">{{ $i18n('events.needs.title') }}</div>
    <div class="text-body-small text-medium-emphasis mb-2">{{ $i18n('events.needs.formHint') }}</div>

    <v-card
      v-for="(need, index) in draft.needs"
      :key="need.id"
      class="pa-2 mb-2"
      variant="outlined"
    >
      <div class="d-flex flex-wrap align-center ga-2">
        <v-text-field
          v-model.number="need.quantity"
          class="quantity"
          density="compact"
          hide-details
          :label="$i18n('events.needs.quantity')"
          min="1"
          type="number"
          variant="outlined"
        />

        <v-text-field
          v-model="need.label"
          :autofocus="need.id === addedId"
          class="flex-grow-1 label"
          density="compact"
          hide-details
          :label="$i18n('events.needs.label')"
          variant="outlined"
        />

        <v-btn
          :aria-label="$i18n('common.delete')"
          icon="mdi-delete-outline"
          size="small"
          variant="text"
          @click="draft.needs.splice(index, 1)"
        />
      </div>

      <div class="d-flex flex-wrap ga-2 mt-2">
        <v-text-field
          v-model="need.startTime"
          class="time"
          density="compact"
          hide-details
          :label="$i18n('events.form.startTime')"
          type="time"
          variant="outlined"
        />

        <v-text-field
          v-model="need.endTime"
          class="time"
          density="compact"
          hide-details
          :label="$i18n('events.form.endTime')"
          type="time"
          variant="outlined"
        />
      </div>

      <div v-if="need.signedUp > 0" class="text-body-small text-medium-emphasis mt-1">
        {{ $i18n('events.needs.signedUp', need.signedUp) }}
      </div>
    </v-card>

    <v-btn
      prepend-icon="mdi-plus"
      size="small"
      variant="text"
      @click="addNeed"
    >
      {{ $i18n('events.needs.add') }}
    </v-btn>
  </div>
</template>

<script setup>
  import { computed, ref } from 'vue'
  import { useEventAudience } from '@/composables/useEventAudience'

  // The dialog's draft, edited in place; needs as [{ id, label, quantity, startTime, endTime, signedUp }]
  const draft = defineModel('draft', { type: Object, required: true })
  const details = computed(() => draft.value.details)

  // The whole school or some classes; grade levels stay readable on events but aren't offered
  const AUDIENCES = ['all', 'class']
  const { classOptions } = useEventAudience()

  // A new id every time, so a removed need's sign-ups never land on another one; the new need takes the focus
  const addedId = ref(null)
  function addNeed () {
    addedId.value = `n${Date.now().toString(36)}`
    draft.value.needs.push({ id: addedId.value, label: '', quantity: 2, startTime: '', endTime: '', signedUp: 0 })
  }
</script>

<style scoped>
.time {
  max-width: 160px;
}

.quantity {
  max-width: 90px;
}

.label {
  min-width: 180px;
}
</style>
