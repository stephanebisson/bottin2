import { collection, getDocs } from 'firebase/firestore'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { db } from '@/firebase'
import { CommitteeRepository } from '@/repositories/CommitteeRepository.js'
import { EventRepository } from '@/repositories/EventRepository.js'
import { ParentRepository } from '@/repositories/ParentRepository.js'
import { StaffRepository } from '@/repositories/StaffRepository.js'
import { StudentRepository } from '@/repositories/StudentRepository.js'
import { TimetableRepository } from '@/repositories/TimetableRepository.js'
import { getCurrentSchoolYear } from '@/utils/schoolYear'

// Loaded data is reused for 5 minutes unless a reload is forced
const CACHE_DURATION = 5 * 60 * 1000

/**
 * A collection loaded on demand and cached: its items, loading flag and error,
 * and load(forceRefresh). Calls made while a load is running share it.
 */
function createCachedCollection (name, fetchAll) {
  const items = ref([])
  const loading = ref(false)
  const error = ref(null)
  let lastUpdated = null
  let inFlight = null

  const load = async (forceRefresh = false) => {
    if (!forceRefresh && lastUpdated && Date.now() - lastUpdated < CACHE_DURATION) {
      return items.value
    }
    if (inFlight) {
      return inFlight
    }

    inFlight = (async () => {
      loading.value = true
      error.value = null
      try {
        items.value = await fetchAll()
        lastUpdated = Date.now()
        return items.value
      } catch (error_) {
        console.error(`Error loading ${name}:`, error_)
        error.value = error_.message || `Failed to load ${name}`
        throw error_
      } finally {
        loading.value = false
        inFlight = null
      }
    })()
    return inFlight
  }

  return { items, loading, error, load }
}

export const useFirebaseDataStore = defineStore('firebaseData', () => {
  const studentRepository = new StudentRepository()
  // Full records: the signed-in parent's own (currentParent) and the admin committee search
  const parentRepository = new ParentRepository()
  // What every page shows, admins included: no contact information for parents who haven't confirmed it.
  // Admin pages that need full records (admin/parents, admin/students, admin/feedback) read /parents themselves.
  const parentDirectoryRepository = new ParentRepository('parentDirectory')
  const staffRepository = new StaffRepository()
  const committeeRepository = new CommitteeRepository()
  const eventRepository = new EventRepository()
  const timetableRepository = new TimetableRepository()

  const students = createCachedCollection('students', () => studentRepository.getAll())
  const parents = createCachedCollection('parents', () => parentDirectoryRepository.getAll())
  const staff = createCachedCollection('staff', () => staffRepository.getAll())
  const committees = createCachedCollection('committees', () => committeeRepository.getAll())
  // The current school year's calendar
  const events = createCachedCollection('events', () => eventRepository.getBySchoolYear(getCurrentSchoolYear()))
  // The current school year's weekly specialist classes
  const timetable = createCachedCollection('timetable', () => timetableRepository.getBySchoolYear(getCurrentSchoolYear()))
  const classes = createCachedCollection('classes', async () => {
    const snapshot = await getDocs(collection(db, 'classes'))
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
  })

  // The signed-in user's own parent record (null for staff-only users),
  // loaded on sign-in so pages don't need all parents to know who "me" is
  const currentParent = ref(null)
  let currentParentEmail = null

  const loadCurrentParent = async email => {
    currentParentEmail = email || null
    if (!email) {
      currentParent.value = null
      return null
    }
    try {
      currentParent.value = await parentRepository.getByEmail(email)
    } catch (error_) {
      console.error('Error loading current parent:', error_)
      currentParent.value = null
    }
    return currentParent.value
  }

  // Pull-to-refresh and the app bar refresh button
  const loadAllDTOData = async (forceRefresh = false) => {
    await Promise.all([
      parents.load(forceRefresh),
      students.load(forceRefresh),
      staff.load(forceRefresh),
      committees.load(forceRefresh),
      classes.load(forceRefresh),
      events.load(forceRefresh),
      timetable.load(forceRefresh),
      forceRefresh ? loadCurrentParent(currentParentEmail) : Promise.resolve(),
    ])
  }

  return {
    currentParent,
    loadCurrentParent,

    studentsDTO: students.items,
    studentsLoadingDTO: students.loading,
    studentsErrorDTO: students.error,
    loadStudentsDTO: students.load,

    parentsDTO: parents.items,
    parentsLoadingDTO: parents.loading,
    parentsErrorDTO: parents.error,
    loadParentsDTO: parents.load,
    // Admin only (committee edit dialog): full records, whose emails tell parents with the same name apart
    loadParentsWithContactDTO: () => parentRepository.getAll(),

    staffDTO: staff.items,
    staffLoadingDTO: staff.loading,
    staffErrorDTO: staff.error,
    loadStaffDTO: staff.load,
    refreshStaffDTO: () => staff.load(true),

    committeesDTO: committees.items,
    committeesLoadingDTO: committees.loading,
    committeesErrorDTO: committees.error,
    loadCommitteesDTO: committees.load,
    refreshCommitteesDTO: () => committees.load(true),
    committeeRepository,

    eventsDTO: events.items,
    eventsLoadingDTO: events.loading,
    eventsErrorDTO: events.error,
    loadEventsDTO: events.load,
    refreshEventsDTO: () => events.load(true),
    eventRepository,

    timetableDTO: timetable.items,
    timetableLoadingDTO: timetable.loading,
    timetableErrorDTO: timetable.error,
    loadTimetableDTO: timetable.load,
    refreshTimetableDTO: () => timetable.load(true),
    timetableRepository,

    classes: classes.items,
    classesLoading: classes.loading,
    classesError: classes.error,
    loadClasses: classes.load,

    loadAllDTOData,
  }
})
