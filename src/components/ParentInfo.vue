<template>
  <div class="parent-info" :class="variant">
    <!-- Header with name and chips (for compact variant) -->
    <div v-if="variant === 'compact'" class="d-flex justify-space-between align-start mb-2">
      <div class="d-flex align-center flex-wrap">
        <div class="text-body-medium font-weight-medium me-2">
          <HighlightedText
            :query="searchQuery"
            :text="parentName"
          />
        </div>
      </div>

      <v-chip
        v-if="showRole && role"
        :color="LEAD_ROLES.includes(role) ? 'primary' : 'grey'"
        size="x-small"
        variant="outlined"
      >
        {{ getRoleDisplay(role) }}
      </v-chip>

      <v-chip
        v-else-if="showMemberType && memberType"
        :color="memberTypeColor"
        size="x-small"
        variant="outlined"
      >
        {{ $i18n(memberTypeLabelKey) }}
      </v-chip>
    </div>

    <!-- Parent Name (for other variants) -->
    <div v-else class="text-title-small font-weight-bold mb-1">
      <HighlightedText
        :query="searchQuery"
        :text="parentName"
      />
    </div>

    <!-- Committees (if showCommittees) -->
    <div
      v-if="showCommittees && committees.length > 0"
      class="text-body-small mb-1 text-accent font-italic"
    >
      {{ committees.join(', ') }}
    </div>

    <!-- Contact Info (if showContact) -->
    <div v-if="showContact" class="contact-info">
      <div v-if="parent.classLabel" :class="variant === 'compact' ? 'text-body-small d-flex align-center mb-1' : 'text-body-medium d-flex align-center mb-1'">
        <v-icon class="me-1" :size="variant === 'compact' ? 12 : 16">mdi-google-classroom</v-icon>
        <OrdinalText :text="parent.classLabel" />
      </div>

      <div v-if="parent.email" :class="variant === 'compact' ? 'text-body-small d-flex align-center mb-1' : 'text-body-medium d-flex align-center mb-1'">
        <v-icon class="me-1" :size="variant === 'compact' ? 12 : 16">mdi-email</v-icon>
        <a class="text-decoration-none" :href="`mailto:${parent.email}`">{{ parent.email }}</a>
      </div>

      <div v-if="parent.phone" :class="variant === 'compact' ? 'text-body-small d-flex align-center mb-1' : 'text-body-medium d-flex align-center mb-1'">
        <v-icon class="me-1" :size="variant === 'compact' ? 12 : 16">mdi-phone</v-icon>
        <a class="text-decoration-none" :href="`tel:${parent.phone}`">{{ formatPhone(parent.phone) }}</a>
      </div>
    </div>

    <!-- Address (if showAddress) -->
    <div v-if="showAddress && formattedAddress" class="text-body-medium d-flex align-center mb-1">
      <v-icon class="me-1" size="16">mdi-map-marker</v-icon>

      <HighlightedText
        :query="searchQuery"
        :text="formattedAddress"
      />
    </div>

    <!-- Interests (if showInterests) -->
    <div v-if="showInterests && parent.interests?.length" class="text-body-medium d-flex align-center mb-2">
      <v-icon class="me-1" color="secondary" size="16">mdi-heart</v-icon>
      <span>{{ displayedInterests }}</span>
    </div>

  </div>
</template>

<script setup>
  import { computed } from 'vue'
  import HighlightedText from '@/components/HighlightedText.vue'
  import { useTranslate } from '@/composables/useTranslate'
  import { LEAD_ROLES } from '@/config/committees'
  import { getInterestNames } from '@/config/interests'
  import { getRoleDisplay } from '@/utils/committeeRoleHelpers'

  const $i18n = useTranslate()

  const props = defineProps({
    parent: {
      type: Object,
      required: true,
    },
    searchQuery: {
      type: String,
      default: '',
    },
    variant: {
      type: String,
      default: 'detailed',
      validator: value => ['detailed', 'compact', 'minimal'].includes(value),
    },
    showCommittees: {
      type: Boolean,
      default: false,
    },
    showContact: {
      type: Boolean,
      default: true,
    },
    showAddress: {
      type: Boolean,
      default: false,
    },
    showInterests: {
      type: Boolean,
      default: false,
    },
    showMemberType: {
      type: Boolean,
      default: false,
    },
    showRole: {
      type: Boolean,
      default: false,
    },
    committees: {
      type: Array,
      default: () => [],
    },
    memberType: {
      type: String,
      default: null,
    },
    role: {
      type: String,
      default: null,
    },
  })

  const memberTypeColor = computed(() => ({ staff: 'staff', student: 'feve' })[props.memberType] || 'grey')
  const memberTypeLabelKey = computed(() => ({ staff: 'committees.staff', student: 'committees.student', grandparent: 'committees.grandparent' })[props.memberType] || 'committees.parent')

  const parentName = computed(() => {
    if (props.parent.fullName) {
      return props.parent.fullName
    }
    if (props.parent.first_name && props.parent.last_name) {
      return `${props.parent.first_name} ${props.parent.last_name}`
    }
    return props.parent.email || 'Unknown'
  })

  const formattedAddress = computed(() => {
    if (!props.parent) return ''

    const addressParts = []
    if (props.parent.address) addressParts.push(props.parent.address)
    if (props.parent.city) addressParts.push(props.parent.city)
    if (props.parent.postal_code) addressParts.push(props.parent.postal_code)

    return addressParts.length > 0 ? addressParts.join(', ') : ''
  })

  function formatPhone (phone) {
    if (!phone) return ''

    const cleaned = phone.toString().replace(/\D/g, '')

    if (cleaned.length === 10) {
      return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`
    }

    return phone
  }

  const displayedInterests = computed(() => {
    if (!props.parent.interests?.length) return ''
    return getInterestNames(props.parent.interests, $i18n).join(', ')
  })
</script>

<style scoped>
.parent-info.detailed {
  padding: 8px;
  background-color: rgba(0, 0, 0, 0.02);
  border-radius: 4px;
  height: 100%;
}

.parent-info.compact {
  padding: 12px;
  background-color: rgba(0, 0, 0, 0.02);
  border-radius: 4px;
  border-left: 3px solid;
  border: 1px solid rgba(0,0,0,0.12);
}

.parent-info.minimal {
  /* No special styling for minimal variant */
}

.contact-info a {
  color: inherit;
  text-decoration: none;
}

.contact-info a:hover {
  color: rgb(var(--v-theme-primary));
}
</style>
