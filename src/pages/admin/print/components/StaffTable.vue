<template>
  <!-- EF Staff: 3 columns (Title, Name, Email) -->
  <table v-if="variant === 'ef'" class="staff-table">
    <tbody>
      <tr v-for="member in members" :key="member.id">
        <td class="staff-title-cell"><OrdinalText :text="member.title" /></td>
        <td class="staff-name-cell">{{ member.first_name }} {{ member.last_name }}</td>
        <td class="staff-email-cell"><PrintEmail :email="member.email || ''" /></td>
      </tr>
    </tbody>
  </table>

  <!-- SDG Responsables: 3 columns (Name/Title, Phone, Email) -->
  <table v-else-if="variant === 'sdg-resp'" class="staff-table-sdg">
    <tbody>
      <tr v-for="member in members" :key="member.id">
        <td class="sdg-name-title-cell">
          <div class="sdg-staff-name">{{ member.first_name }} {{ member.last_name }}</div>
          <OrdinalText v-if="member.title" class="sdg-staff-title" :text="member.title" />
        </td>

        <td class="sdg-phone-cell">{{ formatPhoneForDisplay(member.phone) || '' }}</td>
        <td class="sdg-email-cell"><PrintEmail :email="member.email || ''" one-line /></td>
      </tr>
    </tbody>
  </table>

  <!-- SDG Éducateurs: 2 columns (Name, Title) -->
  <table v-else-if="variant === 'sdg-edu'" class="staff-table-sdg-edu">
    <tbody>
      <tr v-for="member in members" :key="member.id">
        <td class="sdg-edu-name-cell">{{ member.first_name }} {{ member.last_name }}</td>
        <td class="sdg-edu-title-cell"><OrdinalText :text="member.title" /></td>
      </tr>
    </tbody>
  </table>
</template>

<script setup>
  import { formatPhoneForDisplay } from '@/utils/phoneFormatter'
  import PrintEmail from './PrintEmail.vue'

  defineProps({
    members: {
      type: Array,
      required: true,
    },
    variant: {
      type: String,
      required: true,
      validator: value => ['ef', 'sdg-resp', 'sdg-edu'].includes(value),
    },
  })

</script>

<style scoped>
/* EF Staff Table */
.staff-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--print-size-contact);
  margin-bottom: 0.5rem;
}

.staff-table tbody tr {
  border-bottom: 1px solid #ddd;
}

.staff-table tbody tr:last-child {
  border-bottom: none;
}

.staff-table td {
  padding: 0.25rem 0.35rem;
  vertical-align: top;
}

.staff-title-cell {
  font-size: var(--print-size-detail);
  width: 30%;
  color: #000;
  font-style: italic;
}

.staff-name-cell {
  width: 30%;
  font-weight: 600;
}

.staff-email-cell {
  width: 40%;
  word-break: break-word;
}

/* SDG Staff Table - Different Layout */
.staff-table-sdg {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--print-size-contact);
  margin-bottom: 0.5rem;
}

.staff-table-sdg tbody tr {
  border-bottom: 1px solid #ddd;
}

.staff-table-sdg tbody tr:last-child {
  border-bottom: none;
}

.staff-table-sdg td {
  padding: 0.25rem 0.35rem;
  vertical-align: top;
}

/* Phone and email take their width on one line; the name and title take the rest */
.sdg-name-title-cell {
  width: auto;
}

.sdg-staff-name {
  font-weight: 600;
  font-size: var(--print-size-contact);
  margin-bottom: 0.1rem;
}

.sdg-staff-title {
  font-size: var(--print-size-detail);
  color: #000;
  font-style: italic;
}

.sdg-phone-cell,
.sdg-email-cell {
  width: 1%;
  white-space: nowrap;
}

/* SDG Éducateurs Table - 2 Column Layout */
.staff-table-sdg-edu {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--print-size-contact);
  margin-bottom: 0.5rem;
}

.staff-table-sdg-edu tbody tr {
  border-bottom: 1px solid #ddd;
}

.staff-table-sdg-edu tbody tr:last-child {
  border-bottom: none;
}

.staff-table-sdg-edu td {
  padding: 0.25rem 0.35rem;
  vertical-align: top;
}

.sdg-edu-name-cell {
  width: 50%;
  font-weight: 600;
}

.sdg-edu-title-cell {
  font-size: var(--print-size-detail);
  width: 50%;
  color: #000;
  font-style: italic;
}
</style>
