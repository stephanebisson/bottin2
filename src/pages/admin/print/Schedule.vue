<template>
  <PrintPage id="section-schedule">
    <div class="page-header">
      <h1 class="section-title">Horaire</h1>
    </div>

    <template v-for="(section, index) in SCHOOL_SCHEDULE" :key="index">
      <h2>{{ section.title.fr }}</h2>

      <template v-for="(item, itemIndex) in section.items" :key="itemIndex">
        <p v-if="item.type === 'note'">{{ item.text.fr }}</p>

        <div v-else-if="item.type === 'entry'" class="schedule-entry">
          <span class="time">{{ formatScheduleTime(item, 'fr') }}</span>
          <span class="what">{{ item.what.fr }}</span>

          <!-- The one day this time differs, right under the usual time -->
          <template v-if="item.exception">
            <span class="time exception">{{ item.exception.text?.fr ?? formatScheduleTime(item.exception, 'fr') }}</span>
            <span class="what exception">{{ item.exception.day.fr }}</span>
          </template>
        </div>
      </template>
    </template>
  </PrintPage>
</template>

<script setup>
  import { formatScheduleTime, SCHOOL_SCHEDULE } from '@/config/school'
  import PrintPage from './PrintPage.vue'
</script>

<style scoped>
.page-header {
  margin-bottom: 1.4rem;
}

h2 {
  font-size: var(--print-size-subtitle);
  font-weight: 600;
  margin: 1.4rem 0 0.7rem 0;
  padding-bottom: 0.35rem;
  border-bottom: 2px solid #333;
  color: #000;
}

h2:first-of-type {
  margin-top: 0;
}

p {
  font-size: var(--print-size-text);
  font-weight: 600;
  margin: 1rem 0 0.5rem 0;
  color: #000;
  font-style: italic;
}

.schedule-entry {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.2rem 1.4rem;
  margin: 0.5rem 0;
  padding: 0.5rem 0;
  border-bottom: 1px solid #e0e0e0;
}

.schedule-entry .time {
  font-variant-numeric: tabular-nums;
  font-size: var(--print-size-heading);
  font-weight: 600;
  text-align: right;
  color: #000;
  order: 2;
}

.schedule-entry .what {
  font-size: var(--print-size-heading);
  font-weight: 500;
  color: #000;
  order: 1;
}

/* The exception sits on its own grid row, under the usual time, a step quieter */
.schedule-entry .exception {
  font-size: var(--print-size-text);
  font-weight: 500;
}

.schedule-entry .what.exception {
  grid-area: 2 / 1;
  padding-left: 1rem;
}

.schedule-entry .time.exception {
  grid-area: 2 / 2;
}

/* Add some spacing between sections */
h2 + p {
  margin-top: 0.35rem;
}
</style>
