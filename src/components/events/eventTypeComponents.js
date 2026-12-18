/**
 * The components of each event type: its form section, summary line and event page section,
 * and one component per kind of home card item (homeItems in config/eventTypes.js).
 * Imported here because they are chosen at run time; a type or kind missing here gets the generic view.
 */
import ClassActivityDetail from './ClassActivityDetail.vue'
import ClassActivityForm from './ClassActivityForm.vue'
import ClassActivityHomeItem from './ClassActivityHomeItem.vue'
import ClassActivitySummary from './ClassActivitySummary.vue'
import GenericHomeItem from './GenericHomeItem.vue'
import NoSchoolHomeItem from './NoSchoolHomeItem.vue'
import PedagogicalDayDetail from './PedagogicalDayDetail.vue'
import PedagogicalDayForm from './PedagogicalDayForm.vue'
import PedagogicalDayHomeItem from './PedagogicalDayHomeItem.vue'
import PedagogicalDaySummary from './PedagogicalDaySummary.vue'

export const TYPE_COMPONENTS = {
  pedagogicalDay: { form: PedagogicalDayForm, summary: PedagogicalDaySummary, detail: PedagogicalDayDetail },
  holiday: {},
  classActivity: { form: ClassActivityForm, summary: ClassActivitySummary, detail: ClassActivityDetail },
}

export const HOME_ITEM_COMPONENTS = {
  noSchool: NoSchoolHomeItem,
  pedagogicalDay: PedagogicalDayHomeItem,
  classActivity: ClassActivityHomeItem,
  generic: GenericHomeItem,
}

export function typeComponent (type, part) {
  return TYPE_COMPONENTS[type]?.[part] ?? null
}

export function homeItemComponent (kind) {
  return HOME_ITEM_COMPONENTS[kind] ?? GenericHomeItem
}
