<template>
  <!-- One class, by its grades and teacher: "1re – 2e · Nathalie Simard" -->
  <v-radio-group v-model="classLetter" density="compact" hide-details>
    <v-radio
      v-for="option in classOptions"
      :key="option.value"
      :label="option.label"
      :value="option.value"
    />
  </v-radio-group>
</template>

<script setup>
  import { useEventAudience } from '@/composables/useEventAudience'

  const classLetter = defineModel({ type: String, default: null })

  const { classOptions } = useEventAudience()
</script>
