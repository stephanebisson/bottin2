<template>
  <div class="mb-6">
    <div class="d-flex align-center text-title-small text-medium-emphasis mb-2">
      <v-icon class="me-1" :color="ENTITY_STYLES.school.color" size="small">mdi-clock-outline</v-icon>
      {{ $i18n('dashboard.schoolSchedule') }}
    </div>

    <v-card>
      <v-row no-gutters>
        <!-- Morning and afternoon side by side when there is room -->
        <v-col
          v-for="(section, index) in SCHOOL_SCHEDULE"
          :key="index"
          class="schedule-section"
          cols="12"
          md="6"
        >
          <div class="text-title-small font-weight-bold mb-2">{{ section.title[locale] }}</div>

          <template v-for="(item, itemIndex) in section.items" :key="itemIndex">
            <div v-if="item.type === 'note'" class="note text-body-small text-medium-emphasis font-italic">
              {{ item.text[locale] }}
            </div>

            <div v-else class="entry text-body-medium">
              <div class="d-flex ga-3">
                <span class="flex-grow-1">{{ item.what[locale] }}</span>
                <span class="time font-weight-medium">{{ formatScheduleTime(item, locale) }}</span>
              </div>

              <!-- The one day this time differs, right under the usual time -->
              <div v-if="item.exception" class="d-flex ga-3 text-body-small text-medium-emphasis">
                <span class="flex-grow-1 ps-3">{{ item.exception.day[locale] }}</span>
                <span class="time">{{ item.exception.text?.[locale] ?? formatScheduleTime(item.exception, locale) }}</span>
              </div>
            </div>
          </template>
        </v-col>
      </v-row>
    </v-card>
  </div>
</template>

<script setup>
  import { computed } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { ENTITY_STYLES } from '@/config/entities'
  import { formatScheduleTime, SCHOOL_SCHEDULE } from '@/config/school'

  const bananaI18n = useI18n()
  const locale = computed(() => bananaI18n.locale === 'en' ? 'en' : 'fr')
</script>

<style scoped>
.schedule-section {
  padding: 12px 16px;
}

.note {
  margin: 6px 0 2px;
}

.entry {
  padding: 3px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.time {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
