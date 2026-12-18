/**
 * The components of each event type: its form section, summary line and event page section,
 * the form creating several at once when it has one,
 * and one component per kind of home card item (homeItems in config/eventTypes.js).
 * Imported here because they are chosen at run time; a type or kind missing here gets the generic view.
 */
import ClassActivityDetail from './ClassActivityDetail.vue'
import ClassActivityForm from './ClassActivityForm.vue'
import ClassActivityHomeItem from './ClassActivityHomeItem.vue'
import ClassActivitySummary from './ClassActivitySummary.vue'
import GenericHomeItem from './GenericHomeItem.vue'
import LibraryCreateForm from './LibraryCreateForm.vue'
import NoSchoolHomeItem from './NoSchoolHomeItem.vue'
import ParentMorningCreateForm from './ParentMorningCreateForm.vue'
import PedagogicalDayDetail from './PedagogicalDayDetail.vue'
import PedagogicalDayForm from './PedagogicalDayForm.vue'
import PedagogicalDayHomeItem from './PedagogicalDayHomeItem.vue'
import PedagogicalDaySummary from './PedagogicalDaySummary.vue'
import WorkshopCreateForm from './WorkshopCreateForm.vue'

export const TYPE_COMPONENTS = {
  pedagogicalDay: { form: PedagogicalDayForm, summary: PedagogicalDaySummary, detail: PedagogicalDayDetail },
  holiday: {},
  classActivity: { form: ClassActivityForm, summary: ClassActivitySummary, detail: ClassActivityDetail },
  // Created several at a time with their own form (create), then edited one by one like a class activity
  library: { form: ClassActivityForm, summary: ClassActivitySummary, detail: ClassActivityDetail, create: LibraryCreateForm },
  workshop: { form: ClassActivityForm, summary: ClassActivitySummary, detail: ClassActivityDetail, create: WorkshopCreateForm },
  parentMorning: { form: ClassActivityForm, summary: ClassActivitySummary, detail: ClassActivityDetail, create: ParentMorningCreateForm },
}

export const HOME_ITEM_COMPONENTS = {
  noSchool: NoSchoolHomeItem,
  pedagogicalDay: PedagogicalDayHomeItem,
  activity: ClassActivityHomeItem,
  generic: GenericHomeItem,
}

export function typeComponent (type, part) {
  return TYPE_COMPONENTS[type]?.[part] ?? null
}

export function homeItemComponent (kind) {
  return HOME_ITEM_COMPONENTS[kind] ?? GenericHomeItem
}
