import { computed } from 'vue'
import { useI18n } from 'vue-banana-i18n'
import { useEventActions } from '@/composables/useEventActions'
import { useEventAudience } from '@/composables/useEventAudience'
import { useTranslate } from '@/composables/useTranslate'
import { schoolDays } from '@/config/eventTypes'
import { subjectTeacher } from '@/config/timetable'
import { useAuthStore } from '@/stores/auth'
import { useFirebaseDataStore } from '@/stores/firebaseData'
import { formatTimeRange } from '@/utils/eventDates'
import { allTimetableSessions } from '@/utils/timetable'

/**
 * The timetable's sessions this school year, from the slots and the calendar's first and last
 * day of school and no-school days. The page loads the timetable, events, classes, staff and students.
 */
export function useTimetable () {
  const $i18n = useTranslate()
  const bananaI18n = useI18n()
  const authStore = useAuthStore()
  const firebaseStore = useFirebaseDataStore()
  const { myChildren } = useEventActions()
  const { classOptions } = useEventAudience()

  // A day off school: a no-school event (pedagogical day, holiday) not cancelled, over that date
  const noSchoolEvents = computed(() => firebaseStore.eventsDTO.filter(event => event.isNoSchool && !event.isCancelled))
  const isNoSchool = date => noSchoolEvents.value.some(event => event.startDate <= date && date <= event.endDate)

  const sessions = computed(() => {
    const { first, last } = schoolDays(firebaseStore.eventsDTO)
    return allTimetableSessions(firebaseStore.timetableDTO, { first, last, isNoSchool })
  })

  // The classes of the user's children; admins see every class
  const myClasses = computed(() => new Set(myChildren.value.map(child => child.className).filter(Boolean)))
  const visibleSessions = computed(() => (authStore.isAdmin
    ? sessions.value
    : sessions.value.filter(session => myClasses.value.has(session.classLetter))))

  const classLabel = letter => classOptions.value.find(option => option.value === letter)?.label ?? ''

  // "Anglais · 1re – 2e · Nathalie Simard"
  const sessionTitle = session => [$i18n(`timetable.subject.${session.slot.subject}`), classLabel(session.classLetter)]
    .filter(Boolean)
    .join(' · ')

  const sessionTime = session => formatTimeRange(session.startTime, session.endTime, bananaI18n.locale)

  // The subject's teacher, from the staff title
  const sessionTeacher = session => subjectTeacher(session.slot.subject, firebaseStore.staffDTO)?.fullName ?? ''

  return { sessions, visibleSessions, sessionTitle, sessionTime, sessionTeacher, classLabel }
}
