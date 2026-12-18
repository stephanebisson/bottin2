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

  // "1re et 2e année": the grades of the class's students
  function levelsOf (classLetter) {
    return [...new Set(firebaseStore.studentsDTO
      .filter(student => student.className === classLetter && student.level)
      .map(student => student.level))]
      .toSorted((a, b) => a - b)
  }

  function classLevels (levels) {
    if (levels.length <= 1) {
      return levels.map(level => formatGradeLevel(level, bananaI18n.locale)).join('')
    }
    if (bananaI18n.locale === 'fr') {
      return `${levels.slice(0, -1).map(level => formatGradeLevelCompact(level)).join(', ')} et ${formatGradeLevel(levels.at(-1), 'fr')}`
    }
    return `Grades ${levels.join(', ')}`
  }

  // Each class by name, with its grades and teacher: { value, title, levels, teacher, firstLevel }
  const classOptions = computed(() => (firebaseStore.classes ?? [])
    .map(classItem => {
      const value = classItem.classLetter ?? classItem.id
      const levels = levelsOf(value)
      const teacher = firebaseStore.staffDTO.find(member => member.id === classItem.teacher)
      return {
        value,
        title: classItem.className || teacher?.fullName || '',
        levels: classLevels(levels),
        firstLevel: levels[0] ?? 99,
        teacher: teacher?.fullName ?? '',
      }
    })
    .filter(option => option.title)
    // Youngest grades first, then by name
    .toSorted((a, b) => a.firstLevel - b.firstLevel || a.title.localeCompare(b.title)))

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
