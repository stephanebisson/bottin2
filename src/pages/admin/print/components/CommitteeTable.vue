<template>
  <table :class="compact ? 'committee-table-compact' : 'committee-table'">
    <tbody>
      <!-- With role grouping -->
      <template v-if="groupByRole">
        <template v-for="roleGroup in roleGroups" :key="roleGroup.role">
          <!-- Role header row -->
          <tr class="role-header-row">
            <td class="role-header-cell" colspan="3">
              {{ getRoleDisplay(roleGroup.role || 'Membre', roleGroup.members.length) }}
            </td>
          </tr>
          <!-- Member rows -->
          <tr v-for="member in roleGroup.members" :key="member.memberId" class="member-row">
            <td class="member-name-cell">
              {{ member.fullName }}
            </td>

            <!-- Students (fèves): level and teacher instead of phone and email -->
            <td v-if="member.memberType === 'student'" class="student-class-cell" colspan="2">
              <OrdinalText :text="formatGradeLevelCompact(member.level)" />
              {{ member.teacherFirstName }}
            </td>

            <template v-else>
              <td class="phone-cell">
                {{ formatPhoneForDisplay(member.phone) || '' }}
              </td>

              <td class="email-cell">
                <PrintEmail :email="member.email || ''" one-line />
              </td>
            </template>
          </tr>
        </template>
      </template>

      <!-- Without role grouping (flat list, bold leads) -->
      <template v-else>
        <tr v-for="member in members" :key="member.memberId" class="member-row" :class="{ 'member-bold': member.isLead }">
          <td class="member-name-cell">
            {{ member.fullName }}
          </td>

          <!-- Students (fèves): level and teacher instead of phone and email -->
          <td v-if="member.memberType === 'student'" class="student-class-cell" colspan="2">
            <OrdinalText :text="formatGradeLevelCompact(member.level)" />
            {{ member.teacherFirstName }}
          </td>

          <template v-else>
            <td class="phone-cell">
              {{ formatPhoneForDisplay(member.phone) || '' }}
            </td>

            <td class="email-cell">
              <PrintEmail :email="member.email || ''" one-line />
            </td>
          </template>
        </tr>
      </template>
    </tbody>
  </table>
</template>

<script setup>
  import { getRoleDisplay } from '@/utils/committeeRoleHelpers'
  import { formatGradeLevelCompact } from '@/utils/gradeFormatter'
  import { formatPhoneForDisplay } from '@/utils/phoneFormatter'
  import PrintEmail from './PrintEmail.vue'

  defineProps({
    members: {
      type: Array,
      default: () => [],
    },
    roleGroups: {
      type: Array,
      default: () => [],
    },
    groupByRole: {
      type: Boolean,
      default: false,
    },
    compact: {
      type: Boolean,
      default: false,
    },
  })

</script>

<style scoped>
/* Same columns on every committee page of the booklet: name on the left (takes the rest, wraps
   first), phone at a fixed position in the middle, email right-aligned on one line (a longer email
   widens its column at the name's expense) */
.committee-table,
.committee-table-compact {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--print-size-contact);
  line-height: 1.2;
}

.committee-table-compact {
  margin-bottom: 0.35rem;
}

.committee-table td,
.committee-table-compact td {
  padding: 0.25rem 0.35rem;
  vertical-align: top;
}

/* Role header row */
.role-header-row {
  border-top: 1px solid #ddd;
}

.role-header-row:first-child {
  border-top: none;
}

.role-header-cell {
  font-weight: 600;
  font-size: var(--print-size-contact);
  color: #000;
  padding: 0.25rem 0.35rem !important;
}

.member-name-cell {
  width: auto;
  text-align: left;
}

/* Wide enough for "(514) 555-1234" */
.phone-cell {
  width: 8.5em;
  white-space: nowrap;
  text-align: left;
}

.email-cell {
  width: 42%;
  white-space: nowrap;
  text-align: right;
}

/* Fèves: grade and teacher start where phones start */
.student-class-cell {
  white-space: nowrap;
  text-align: left;
}

.member-bold {
  font-weight: 700;
}
</style>
