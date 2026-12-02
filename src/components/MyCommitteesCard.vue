<template>
  <div v-if="committees.length > 0" class="mb-6">
    <div class="d-flex align-center text-title-small text-medium-emphasis mb-2">
      <v-icon class="me-1" :color="ENTITY_STYLES.committee.color" size="small">{{ ENTITY_STYLES.committee.icon }}</v-icon>
      {{ $i18n('dashboard.myCommittees') }}
      <v-spacer />

      <v-btn
        append-icon="mdi-chevron-right"
        size="small"
        to="/committees"
        variant="text"
      >
        {{ $i18n('nav.committees') }}
      </v-btn>
    </div>

    <!-- One small card per committee, all the same size, as many per row as fit: there is little to say about each -->
    <div class="committee-grid">
      <v-card
        v-for="{ committee, role, leads, membersMailto } in committees"
        :key="committee.id"
        class="d-flex flex-column"
      >
        <!-- The name opens the committees page at this committee; the committee's own channels sit beside it -->
        <div class="committee-header bg-primary d-flex align-center">
          <router-link class="committee-name" :to="`/committees#committee-${committee.id}`">{{ committee.name }}</router-link>

          <v-btn
            v-if="committee.email"
            :aria-label="$i18n('dashboard.emailContact', committee.name)"
            density="compact"
            :href="`mailto:${committee.email}`"
            icon="mdi-email"
            size="small"
            variant="text"
          />

          <v-btn
            v-if="committee.phone"
            :aria-label="$i18n('dashboard.callContact', committee.name)"
            density="compact"
            :href="`tel:${committee.phone}`"
            icon="mdi-phone"
            size="small"
            variant="text"
          />

          <v-btn
            v-if="committee.url"
            :aria-label="$i18n('dashboard.visitWebsite', committee.name)"
            density="compact"
            :href="ensureHttps(committee.url)"
            icon="mdi-web"
            rel="noopener noreferrer"
            size="small"
            target="_blank"
            variant="text"
          />
        </div>

        <div class="committee-body flex-grow-1">
          <!-- My role and the committee's size -->
          <div class="d-flex align-center ga-3">
            <v-chip
              v-if="role"
              :color="LEAD_ROLES.includes(role) ? 'primary' : undefined"
              size="x-small"
              variant="tonal"
            >
              {{ role }}
            </v-chip>

            <span class="text-medium-emphasis">
              {{ $i18n('committees.memberCount', committee.members.length) }}
            </span>
          </div>

          <!-- One row per lead, their shortcuts lined up on the right -->
          <div v-if="leads.length > 0" class="leads">
            <div v-for="{ person: lead, isMe } in leads" :key="lead.id" class="d-flex align-center">
              <v-icon class="me-2" color="primary" size="small" :title="$i18n('dashboard.committeeLeads')">mdi-account-star</v-icon>
              <span class="lead-name">{{ lead.fullName }}</span>

              <!-- Never offer to email or call yourself -->
              <v-btn
                v-if="lead.email && !isMe"
                :aria-label="$i18n('dashboard.emailContact', lead.fullName)"
                density="compact"
                :href="`mailto:${lead.email}`"
                icon="mdi-email"
                size="small"
                variant="text"
              />

              <v-btn
                v-if="lead.phone && !isMe"
                :aria-label="$i18n('dashboard.callContact', lead.fullName)"
                density="compact"
                :href="`tel:${lead.phone}`"
                icon="mdi-phone"
                size="small"
                variant="text"
              />
            </div>
          </div>
        </div>

        <!-- Any member can write to the rest of the committee; pinned to the bottom so it lines up across cards -->
        <template v-if="membersMailto">
          <v-divider />

          <div class="committee-footer">
            <v-btn
              density="compact"
              :href="membersMailto"
              prepend-icon="mdi-email-multiple"
              size="small"
              variant="text"
            >
              {{ $i18n('dashboard.emailCommitteeMembers') }}
            </v-btn>
          </div>
        </template>
      </v-card>
    </div>
  </div>
</template>

<script setup>
  import { computed } from 'vue'
  import { useTranslate } from '@/composables/useTranslate'
  import { LEAD_ROLES } from '@/config/committees'
  import { ENTITY_STYLES } from '@/config/entities'
  import { useAuthStore } from '@/stores/auth'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { ensureHttps } from '@/utils/url'

  const $i18n = useTranslate()
  const authStore = useAuthStore()
  const firebaseStore = useFirebaseDataStore()

  // The signed-in user sits on committees as a parent, as staff, or both
  const myIds = computed(() => {
    const email = authStore.userEmail.toLowerCase()
    const staff = email ? firebaseStore.staffDTO.find(s => s.email?.toLowerCase() === email) : null
    return new Set([firebaseStore.currentParent?.id, staff?.id].filter(Boolean))
  })

  // A committee member's parent or staff record; students have no contact info to offer
  function memberPerson (member) {
    if (member.member_type === 'parent') return firebaseStore.parentsDTO.find(p => p.id === member.memberId)
    if (member.member_type === 'staff') return firebaseStore.staffDTO.find(s => s.id === member.memberId)
    return null
  }

  const committees = computed(() => firebaseStore.committeesDTO
    .filter(committee => committee.members.some(m => myIds.value.has(m.memberId)))
    .toSorted((a, b) => a.name.localeCompare(b.name))
    .map(committee => {
      const role = committee.members.find(m => myIds.value.has(m.memberId)).role
      const leads = committee.members
        .filter(m => LEAD_ROLES.includes(m.role))
        .map(m => {
          const person = memberPerson(m)
          return person && { person, isMe: myIds.value.has(m.memberId) }
        })
        .filter(Boolean)
      return {
        committee,
        role,
        leads,
        membersMailto: mailtoMembers(committee),
      }
    }),
  )

  // Every other member in Bcc, so members' addresses stay private from each other
  function mailtoMembers (committee) {
    const emails = committee.members
      .filter(m => !myIds.value.has(m.memberId))
      .map(m => memberPerson(m)?.email)
      .filter(Boolean)
    return emails.length > 0 ? `mailto:?bcc=${[...new Set(emails)].join(',')}` : null
  }
</script>

<style scoped>
.committee-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  grid-auto-rows: 1fr;
  gap: 12px;
}

/* Same blue band as a class card */
.committee-header {
  gap: 2px;
  padding: 4px 8px 4px 16px;
  min-height: 40px;
}

.committee-name {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.committee-name:hover {
  text-decoration: underline;
}

.committee-body {
  padding: 10px 8px 10px 16px;
  font-size: 0.8125rem;
}

.leads {
  display: grid;
  gap: 2px;
  margin-top: 8px;
}

/* The name takes the room, so shortcuts line up on the right from one row to the next */
.lead-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Lined up with the card's text */
.committee-footer {
  padding: 4px 8px;
}

/* Shortcuts get room around them so each is easy to tap */
.v-btn--icon + .v-btn--icon {
  margin-inline-start: 6px;
}
</style>
