<template>
  <v-card>
    <!-- Dialog Header -->
    <v-card-title class="d-flex align-center justify-space-between bg-primary text-white">
      <div class="d-flex align-center gap-3">
        <v-icon class="mr-3">mdi-account-group-outline</v-icon>
        <span>{{ committee.name }}</span>
      </div>

      <v-btn
        density="comfortable"
        icon="mdi-close"
        variant="text"
        @click="$emit('close')"
      />
    </v-card-title>

    <!-- Committee Name (Read-only) -->
    <v-card-subtitle class="pa-4 pb-0">
      <v-chip color="primary" variant="tonal">
        {{ committee.name }}
      </v-chip>
    </v-card-subtitle>

    <v-card-text class="pa-4">
      <div v-if="loading" class="text-center py-8">
        <v-progress-circular color="primary" indeterminate />
        <p class="mt-4">{{ $i18n('committees.loadingMembers') }}</p>
      </div>

      <div v-else-if="error" class="text-center py-4">
        <v-alert type="error">{{ error }}</v-alert>
      </div>

      <div v-else>
        <!-- Current Members -->
        <div class="mb-6">
          <div class="d-flex align-center justify-space-between mb-4">
            <h3 class="text-title-large">{{ $i18n('committees.currentMembers') }}</h3>

            <v-btn
              color="primary"
              prepend-icon="mdi-plus"
              size="small"
              @click="showAddMember = true"
            >
              {{ $i18n('committees.addMember') }}
            </v-btn>
          </div>

          <!-- Members List -->
          <div v-if="members.length > 0" class="space-y-2">
            <v-card
              v-for="(member, index) in members"
              :key="member.memberId"
              class="pa-3"
              variant="outlined"
            >
              <div class="d-flex align-center justify-space-between">
                <div class="d-flex align-center gap-3">
                  <div>
                    <div class="font-weight-medium">{{ member.fullName || member.email }}</div>
                    <div class="text-body-medium text-medium-emphasis"><OrdinalText :text="member.email || member.classLabel" /></div>
                  </div>

                  <v-chip
                    :color="member.memberType === 'staff' ? 'staff' : member.memberType === 'student' ? 'feve' : 'grey'"
                    size="small"
                    variant="tonal"
                  >
                    {{ $i18n(memberTypeLabelKey(member.memberType)) }}
                  </v-chip>
                </div>

                <div class="d-flex align-center gap-2">
                  <!-- Role Selection -->
                  <v-select
                    v-model="member.role"
                    density="compact"
                    :disabled="member.memberType === 'student'"
                    hide-details
                    :items="roleItemsFor(member.role)"
                    :label="$i18n('common.role')"
                    style="min-width: 150px;"
                    variant="outlined"
                    @update:model-value="markAsModified(index)"
                  />

                  <!-- Remove Member Button -->
                  <v-btn
                    color="error"
                    density="comfortable"
                    icon="mdi-delete"
                    size="small"
                    variant="text"
                    @click="removeMember(index)"
                  />
                </div>
              </div>
            </v-card>
          </div>

          <div v-else class="text-center py-4 text-medium-emphasis">
            <v-icon class="mb-2 text-medium-emphasis" size="48">mdi-account-group-outline</v-icon>
            <div>{{ $i18n('committees.noMembers') }}</div>
          </div>
        </div>

        <!-- Add Member Section -->
        <v-expand-transition>
          <v-card v-if="showAddMember" class="pa-4 bg-surface-light" variant="outlined">
            <h4 class="text-title-large mb-3 text-medium-emphasis">{{ $i18n('committees.addNewMember') }}</h4>

            <v-row>
              <v-col cols="12" md="6">
                <v-autocomplete
                  v-model="newMemberId"
                  v-model:search="userSearch"
                  clearable
                  item-title="label"
                  item-value="memberId"
                  :items="availableUsers"
                  :label="$i18n('committees.selectUser')"
                  no-filter
                  prepend-inner-icon="mdi-magnify"
                  variant="outlined"
                />
              </v-col>

              <v-col cols="12" md="4">
                <v-select
                  v-model="newMemberRole"
                  :disabled="newMemberIsStudent"
                  :items="roleItems"
                  :label="$i18n('common.role')"
                  variant="outlined"
                />
              </v-col>

              <v-col cols="12" md="2">
                <div class="d-flex gap-2">
                  <v-btn
                    color="primary"
                    :disabled="!newMemberId || !newMemberRole"
                    icon="mdi-check"
                    @click="addMember"
                  />

                  <v-btn
                    icon="mdi-close"
                    @click="cancelAddMember"
                  />
                </div>
              </v-col>
            </v-row>
          </v-card>
        </v-expand-transition>
      </div>
    </v-card-text>

    <!-- Dialog Actions -->
    <v-card-actions class="pa-4 pt-0">
      <v-spacer />

      <v-btn
        variant="text"
        @click="$emit('close')"
      >
        {{ $i18n('common.cancel') }}
      </v-btn>

      <v-btn
        color="primary"
        :disabled="!hasChanges"
        :loading="saving"
        @click="saveChanges"
      >
        {{ $i18n('common.save') }}
      </v-btn>
    </v-card-actions>
  </v-card>
</template>

<script setup>
  import { computed, onMounted, ref, watch } from 'vue'
  import { useI18n } from 'vue-banana-i18n'
  import { FEVES_COMMITTEE_ID, getCommitteeRoles, STUDENT_MEMBER_ROLE } from '@/config/committees'
  import { useFirebaseDataStore } from '@/stores/firebaseData'
  import { getRoleDisplay } from '@/utils/committeeRoleHelpers'
  import { formatStudentTeacher } from '@/utils/gradeFormatter.js'
  import { normalizeText } from '@/utils/search'

  const props = defineProps({
    committee: {
      type: Object,
      required: true,
    },
  })

  const emit = defineEmits(['close', 'updated'])

  // Stores
  const firebaseStore = useFirebaseDataStore()
  const bananaI18n = useI18n()

  // State
  const loading = ref(true)
  const saving = ref(false)
  const error = ref(null)
  const members = ref([])
  const originalMembers = ref([])
  const hasChanges = ref(false)
  const showAddMember = ref(false)
  const newMemberId = ref('')
  const newMemberRole = ref('')
  const userSearch = ref('')
  // Parent emails by id, read once from the full records (the store's directory lacks unconfirmed ones)
  const parentEmails = ref(new Map())

  // Only the fèves committee accepts student members
  const acceptsStudents = computed(() => props.committee.id === FEVES_COMMITTEE_ID)

  // Roles available for this committee
  const availableRoles = computed(() => getCommitteeRoles(props.committee.id))

  // Role items with display text for dropdowns (the student role is set, never chosen)
  const roleItems = computed(() => availableRoles.value
    .filter(role => role !== STUDENT_MEMBER_ROLE)
    .map(role => ({
      value: role,
      title: getRoleDisplay(role),
    })))

  // A member's dropdown keeps their current role even if the committee no longer lists it
  function roleItemsFor (currentRole) {
    if (!currentRole || roleItems.value.some(item => item.value === currentRole)) return roleItems.value
    return [...roleItems.value, { value: currentRole, title: getRoleDisplay(currentRole) }]
  }

  // Initialize members data
  async function initializeMembers () {
    try {
      loading.value = true
      error.value = null

      // Start with existing enriched members from the committee
      const enrichedMembers = props.committee.enrichedMembers || []

      members.value = enrichedMembers.map(member => ({
        memberId: member.memberId, // Store the parent/staff ID
        email: member.email,
        fullName: member.fullName,
        role: member.role,
        memberType: member.memberType,
        classLabel: member.classLabel,
        // Grandparents have no record of their own: their name and phone are kept on the member document
        firstName: member.first_name,
        lastName: member.last_name,
        phone: member.phone,
      }))

      // Store original state for change detection
      // eslint-disable-next-line unicorn/prefer-structured-clone
      originalMembers.value = JSON.parse(JSON.stringify(members.value))
      hasChanges.value = false

      // Set default role for new members
      if (roleItems.value.length > 0) {
        newMemberRole.value = roleItems.value[0].value
      }
    } catch (error_) {
      console.error('Error initializing members:', error_)
      error.value = 'Failed to load committee members'
    } finally {
      loading.value = false
    }
  }

  // Everyone who can be added: parents, staff and, for the fèves, students.
  // The committees page loads them all into the store.
  const candidates = computed(() => {
    const existingMemberIds = new Set(members.value.map(m => m.memberId))
    const people = [
      ...firebaseStore.parentsDTO.map(p => ({ person: p, memberType: 'parent' })),
      ...firebaseStore.staffDTO.map(s => ({ person: s, memberType: 'staff' })),
      ...(acceptsStudents.value ? firebaseStore.studentsDTO.map(s => ({ person: s, memberType: 'student' })) : []),
    ]
    return people
      .filter(({ person }) => !existingMemberIds.has(person.id) && (person.first_name || person.last_name))
      .map(({ person, memberType }) => {
        const fullName = `${person.first_name || ''} ${person.last_name || ''}`.trim()
        const email = memberType === 'student'
          ? null
          : (memberType === 'parent' && parentEmails.value.get(person.id)) || person.email || null
        return {
          memberId: person.id,
          email,
          fullName,
          memberType,
          person,
          searchText: normalizeText(`${fullName} ${email || ''}`),
        }
      })
  })

  const newMemberIsStudent = computed(() =>
    candidates.value.find(u => u.memberId === newMemberId.value)?.memberType === 'student',
  )

  // Students always have the student role, which adults can't have
  watch(newMemberIsStudent, isStudent => {
    if (isStudent) {
      newMemberRole.value = STUDENT_MEMBER_ROLE
    } else if (newMemberRole.value === STUDENT_MEMBER_ROLE) {
      newMemberRole.value = roleItems.value[0]?.value || ''
    }
  })

  function memberTypeLabelKey (memberType) {
    return ({ staff: 'committees.staff', student: 'committees.student', grandparent: 'committees.grandparent' })[memberType] || 'committees.parent'
  }

  // Labels are built only for shown results (a student's needs their class)
  function withLabel (user) {
    if (user.memberType === 'student') {
      const classLabel = formatStudentTeacher(user.person, firebaseStore.classes, firebaseStore.staffDTO, bananaI18n.locale)
      return { ...user, classLabel, label: `${user.fullName} (${classLabel}) - ${bananaI18n.i18n('committees.student')}` }
    }
    const type = bananaI18n.i18n(user.memberType === 'staff' ? 'committees.staff' : 'committees.parent')
    return { ...user, label: user.email ? `${user.fullName} (${user.email}) - ${type}` : `${user.fullName} - ${type}` }
  }

  // Every word typed must appear somewhere in the name or email, in any order,
  // ignoring accents and case: "bis st" finds "Stéphane Bisson"
  const availableUsers = computed(() => {
    const selected = candidates.value.find(u => u.memberId === newMemberId.value)
    const selectedItem = selected ? withLabel(selected) : null
    if (selectedItem && userSearch.value === selectedItem.label) return [selectedItem]

    const words = normalizeText(userSearch.value).split(/\s+/).filter(Boolean)
    if (words.join('').length < 2) return selectedItem ? [selectedItem] : []

    return candidates.value
      .filter(u => words.every(word => u.searchText.includes(word)))
      .toSorted((a, b) => a.fullName.localeCompare(b.fullName, 'fr'))
      .slice(0, 50)
      .map(u => withLabel(u))
  })

  // Add new member
  function addMember () {
    const candidate = candidates.value.find(u => u.memberId === newMemberId.value)
    if (!candidate) return
    const selectedUser = withLabel(candidate)

    members.value.push({
      memberId: selectedUser.memberId, // Store the parent/staff ID
      email: selectedUser.email,
      fullName: selectedUser.fullName,
      role: selectedUser.memberType === 'student' ? STUDENT_MEMBER_ROLE : newMemberRole.value,
      memberType: selectedUser.memberType,
      classLabel: selectedUser.classLabel,
    })

    // Reset add member form
    cancelAddMember()
    markAsModified()
  }

  // Cancel adding member
  function cancelAddMember () {
    showAddMember.value = false
    newMemberId.value = ''
    newMemberRole.value = roleItems.value[0]?.value || ''
    userSearch.value = ''
  }

  // Remove member
  function removeMember (index) {
    members.value.splice(index, 1)
    markAsModified()
  }

  // Mark as modified
  function markAsModified () {
    hasChanges.value = JSON.stringify(members.value) !== JSON.stringify(originalMembers.value)
  }

  // Save changes
  async function saveChanges () {
    try {
      saving.value = true
      error.value = null

      // Use the repository to replace all members
      const membersToSave = members.value.map(m => ({
        memberId: m.memberId, // Already have the parent/staff ID
        role: m.role,
        member_type: m.memberType,
        ...(m.memberType === 'grandparent' && { first_name: m.firstName, last_name: m.lastName, email: m.email, phone: m.phone }),
      }))

      await firebaseStore.committeeRepository.replaceMembers(
        props.committee.id,
        membersToSave,
      )

      emit('updated')
    } catch (error_) {
      console.error('Error saving committee members:', error_)
      error.value = `Failed to save changes: ${error_.message}`
    } finally {
      saving.value = false
    }
  }

  // Watch for changes
  watch(() => members.value, markAsModified, { deep: true })

  async function loadParentEmails () {
    try {
      const parents = await firebaseStore.loadParentsWithContactDTO()
      parentEmails.value = new Map(parents.filter(p => p.email).map(p => [p.id, p.email]))
    } catch (error_) {
      // Search still works on names without them
      console.error('Error loading parent emails:', error_)
    }
  }

  onMounted(async () => {
    loadParentEmails()
    await initializeMembers()
  })
</script>

<style scoped>
  .space-y-2 > * + * {
    margin-top: 8px;
  }
</style>
