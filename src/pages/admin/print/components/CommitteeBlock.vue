<template>
  <div class="committee">
    <div class="committee-header-inline">
      <h3 class="committee-name">
        {{ committee.name }}
        <span v-if="committee.description" class="committee-description">({{ committee.description }})</span>
      </h3>

      <div class="committee-contact-inline">
        <span v-if="committee.email" class="committee-email-inline">{{ committee.email }}</span>
        <span v-if="committee.phone" class="committee-phone-inline">{{ formatPhoneForDisplay(committee.phone) }}</span>
        <span v-if="committee.url" class="committee-url-inline">{{ committee.url }}</span>
      </div>
    </div>

    <!-- Members, one table per role, as on the conseil d'établissement and Fondation pages -->
    <div v-if="roleGroups.length > 0" class="committee-section-compact">
      <CommitteeTable
        v-for="roleGroup in roleGroups"
        :key="roleGroup.role"
        class="role-table"
        compact
        group-by-role
        :role-groups="[roleGroup]"
      />
    </div>

    <p v-else class="committee-empty">Aucun membre pour le moment.</p>
  </div>
</template>

<script setup>
  import { formatPhoneForDisplay } from '@/utils/phoneFormatter'
  import CommitteeTable from './CommitteeTable.vue'

  defineProps({
    committee: {
      type: Object,
      required: true,
    },
    // Members to list grouped by role, in the committee's role order: [{ role, members }]
    // (some committees leave out their volunteers)
    roleGroups: {
      type: Array,
      required: true,
    },
  })
</script>

<style scoped>
.committee {
  margin-bottom: 1.4rem;
}

.committee-header-inline {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 0.5rem;
  padding-bottom: 0.2rem;
  border-bottom: 1px solid #999;
}

/* Left-aligned, also when the description wraps (the page's h3 style centers) */
.committee-header-inline .committee-name {
  text-align: left;
}

.committee-name {
  font-size: var(--print-size-heading);
  font-weight: bold;
  margin: 0;
}

.committee-description {
  font-weight: normal;
  font-style: italic;
  color: #000;
  margin-left: 0.2rem;
}

.committee-contact-inline {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.1rem;
  text-align: right;
}

.committee-email-inline,
.committee-phone-inline,
.committee-url-inline {
  font-size: var(--print-size-contact);
  font-weight: 500;
  color: #000;
  white-space: nowrap;
}

.committee-section-compact {
  margin-bottom: 0.7rem;
}

.committee-empty {
  font-size: var(--print-size-contact);
  font-style: italic;
  margin: 0 0 0.7rem;
  padding-left: 0.4rem;
}

/* Separator between roles, as on the full committee pages (no extra space: the line is enough) */
.role-table + .role-table {
  border-top: 1px solid #ddd;
}

.role-table:not(:last-child) {
  margin-bottom: 0;
}
</style>
