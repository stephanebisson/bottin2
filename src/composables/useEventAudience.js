import { computed } from 'vue'
import { useI18n } from 'vue-banana-i18n'
import { useTranslate } from '@/composables/useTranslate'
import { useFirebaseDataStore } from '@/stores/firebaseData'
import { formatGradeLevel } from '@/utils/gradeFormatter'

/**
 * Who an event is for, in words, and the choices for picking it.
 * Classes go by their name and teacher, never by letter; the page loads classes and staff.
 */
export function useEventAudience () {
  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const firebaseStore = useFirebaseDataStore()

  const levelOptions = computed(() => [1, 2, 3, 4, 5, 6]
    .map(level => ({ value: level, title: formatGradeLevel(level, bananaI18n.locale) })))

  const classOptions = computed(() => (firebaseStore.classes ?? [])
    .map(classItem => {
      const teacher = firebaseStore.staffDTO.find(member => member.id === classItem.teacher)
      return {
        value: classItem.classLetter ?? classItem.id,
        title: classItem.className || teacher?.fullName || '',
        subtitle: teacher?.fullName ?? '',
      }
    })
    .filter(option => option.title)
    .toSorted((a, b) => a.title.localeCompare(b.title)))

  // "Toute l'école", "3e année, 4e année" or "Les bélugas qui chantent"
  function audienceLabel (event) {
    const { type, ids } = event.audience
    if (type === 'level') {
      return ids.toSorted((a, b) => a - b).map(level => formatGradeLevel(level, bananaI18n.locale)).join(', ')
    }
    if (type === 'class') {
      return ids.map(id => classOptions.value.find(option => option.value === id)?.title ?? '').filter(Boolean).join(', ')
    }
    return $i18n('events.audience.all')
  }

  return { levelOptions, classOptions, audienceLabel }
}
