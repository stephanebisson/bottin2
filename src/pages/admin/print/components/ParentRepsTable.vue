<template>
  <!--
    One line per parent representative across the full width: the name on the left, the email on the
    right and the phone centered between them. The columns line up from one rep to the next, and
    nothing wraps unless a line is wider than the page. A thin line separates them from the teacher.
  -->
  <div v-if="reps.length > 0" class="parent-reps">
    <template v-for="(rep, index) in reps" :key="index">
      <div class="parent-rep-name-cell"><RepIcon />{{ ' ' }}{{ rep.name }}</div>
      <div class="parent-rep-phone-cell">{{ rep.phone ? formatPhoneForDisplay(rep.phone) : '' }}</div>
      <div class="parent-rep-email-cell"><PrintEmail :email="rep.email || ''" /></div>
    </template>
  </div>
</template>

<script setup>
  import { computed } from 'vue'
  import { formatPhoneForDisplay } from '@/utils/phoneFormatter'
  import PrintEmail from './PrintEmail.vue'
  import RepIcon from './RepIcon.vue'

  const props = defineProps({
    rep1: {
      type: Object,
      default: null,
    },
    rep2: {
      type: Object,
      default: null,
    },
  })

  const reps = computed(() => [props.rep1, props.rep2].filter(Boolean))
</script>

<style scoped>
.parent-reps {
  display: grid;
  grid-template-columns: auto 1fr auto;
  column-gap: 0.7rem;
  row-gap: 0.1rem;
  border-top: 0.5pt solid #000;
  padding-top: 0.25rem;
  margin-bottom: 0.2rem;
  font-size: var(--print-size-contact);
}

.parent-rep-email-cell {
  text-align: right;
}

/* Breathing room between the icon and the name */
.parent-rep-name-cell :deep(.rep-icon) {
  margin-right: 0.2em;
}

.parent-rep-phone-cell {
  text-align: center;
  white-space: nowrap;
}
</style>
