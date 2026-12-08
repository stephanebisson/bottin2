/**
 * Format grade level with proper ordinal format based on locale
 * @param {string|number} level - The grade level (1-6 or numeric string)
 * @param {string} locale - The locale ('fr' or 'en'). Defaults to 'fr'.
 * @returns {string} Formatted grade level (e.g., "1re année" in French, "1st grade" in English)
 */
export function formatGradeLevel (level, locale = 'fr') {
  // Handle special cases
  if (!level || level === 'Unknown') {
    return level
  }

  const numLevel = Number(level)

  if (locale === 'fr') {
    switch (numLevel) {
      case 1: { return '1re année' }
      case 2: { return '2e année' }
      case 3: { return '3e année' }
      case 4: { return '4e année' }
      case 5: { return '5e année' }
      case 6: { return '6e année' }
      default: { return `${level}e année` }
    }
  } else {
    switch (numLevel) {
      case 1: { return '1st grade' }
      case 2: { return '2nd grade' }
      case 3: { return '3rd grade' }
      case 4: { return '4th grade' }
      case 5: { return '5th grade' }
      case 6: { return '6th grade' }
      default: { return `${level}th grade` }
    }
  }
}

/**
 * Format a student's grade level and teacher name (e.g., "3e année · Marie Tremblay")
 * @param {Object} student - Student with level and className (class letter)
 * @param {Object[]} classes - Classes from the store, to resolve the class letter to its teacher
 * @param {Object[]} staff - Staff from the store, to resolve the teacher ID to a name
 * @param {string} locale - The locale ('fr' or 'en'). Defaults to 'fr'.
 * @returns {string} Formatted label, empty parts omitted
 */
export function formatStudentTeacher (student, classes = [], staff = [], locale = 'fr') {
  const classItem = classes.find(c => c.classLetter === student.className)
  const teacher = classItem && staff.find(s => s.id === classItem.teacher)
  return [
    student.level ? formatGradeLevel(student.level, locale) : null,
    teacher?.fullName || null,
  ].filter(Boolean).join(' · ')
}

/**
 * Format grade level in compact form, without "année" (e.g., "1re", "3e")
 * @param {string|number} level - The grade level (1-6 or numeric string)
 * @returns {string} Compact French ordinal, or '' when the level is unknown
 */
export function formatGradeLevelCompact (level) {
  if (!level || level === 'Unknown') {
    return ''
  }
  return Number(level) === 1 ? '1re' : `${level}e`
}

// French ordinals (1re, 1er, 2e, 12e) standing alone, not inside a word or number
const ORDINAL_PATTERN = /(?<![\p{L}\d])(\d+)(re|er|e)(?![\p{L}\d])/gu

/**
 * Split text so French ordinal suffixes can be shown raised ("1re-2e" → 1, re, -2, e)
 * @param {string} text - Any text, such as a formatted level or a staff title
 * @returns {{ text: string, sup: boolean }[]} Segments in order; suffixes have sup: true
 */
export function splitOrdinals (text) {
  if (!text) {
    return []
  }
  const segments = []
  let lastEnd = 0
  for (const match of text.matchAll(ORDINAL_PATTERN)) {
    const suffixStart = match.index + match[1].length
    segments.push(
      { text: text.slice(lastEnd, suffixStart), sup: false },
      { text: match[2], sup: true },
    )
    lastEnd = suffixStart + match[2].length
  }
  if (lastEnd < text.length) {
    segments.push({ text: text.slice(lastEnd), sup: false })
  }
  return segments
}
