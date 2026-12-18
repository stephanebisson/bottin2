import { computed } from 'vue'
import { useI18n } from 'vue-banana-i18n'
import { useTranslate } from '@/composables/useTranslate'
import { useFirebaseDataStore } from '@/stores/firebaseData'
import { formatGradeLevel, formatGradeLevelCompact } from '@/utils/gradeFormatter'

/**
 * Who an event is for, in words, and the choices for picking it.
 * Classes go by their name and teacher, never by letter; the page loads classes and staff.
 */
export function useEventAudience () {
  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const firebaseStore = useFirebaseDataStore()

  function levelsOf (classLetter) {
    return [...new Set(firebaseStore.studentsDTO
      .filter(student => student.className === classLetter && student.level)
      .map(student => student.level))]
      .toSorted((a, b) => a - b)
  }

  // "1re – 2e": the grades of the class's students
  function classLevels (levels) {
    if (bananaI18n.locale === 'fr') {
      return levels.map(level => formatGradeLevelCompact(level)).join(' – ')
    }
    return levels.length > 0 ? `${levels.length > 1 ? 'Grades' : 'Grade'} ${levels.join(' – ')}` : ''
  }

  // Each class: { value, title (its name), label (its grades and teacher), code }
  const classOptions = computed(() => (firebaseStore.classes ?? [])
    .map(classItem => {
      const value = classItem.classLetter ?? classItem.id
      const levels = levelsOf(value)
      const teacher = firebaseStore.staffDTO.find(member => member.id === classItem.teacher)
      return {
        value,
        title: classItem.className || teacher?.fullName || '',
        // "1re – 2e · Nathalie Simard"
        label: [classLevels(levels), teacher?.fullName].filter(Boolean).join(' · '),
        code: classItem.classCode ?? '',
      }
    })
    .filter(option => option.title)
    // In class code order (171-271, 172-272…), which follows the grades
    .toSorted((a, b) => a.code.localeCompare(b.code) || a.title.localeCompare(b.title)))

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

  return { classOptions, audienceLabel }
}
