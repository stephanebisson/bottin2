import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'
import { EventDTO, NOT_GOING } from '@/dto/EventDTO'
import { ADMIN_ONLY_TYPES, collectHomeItems, fieldLabel, schoolDays } from './eventTypes.js'

describe('firestore.rules', () => {
  test('adminOnlyTypes() lists exactly the adminOnly types of the registry', () => {
    const rules = readFileSync(resolve(import.meta.dirname, '../../firestore.rules'), 'utf8')
    const match = rules.match(/function adminOnlyTypes\(\) \{ return \[([^\]]*)\]; \}/)
    expect(match, 'adminOnlyTypes() not found in firestore.rules').not.toBeNull()
    const ruleTypes = [...match[1].matchAll(/'([^']+)'/g)].map(m => m[1])
    expect(ruleTypes.toSorted()).toEqual(ADMIN_ONLY_TYPES.toSorted())
  })
})

const children = [{ id: 'stu_1', fullName: 'Alice Belo' }, { id: 'stu_2', fullName: 'Léo Belo' }]

function context (now) {
  return { parentId: 'parent_1', children, now: new Date(now), today: now.slice(0, 10) }
}

function pedagogicalDay (fields = {}) {
  return new EventDTO({
    id: 'e1',
    type: 'pedagogicalDay',
    startDate: '2027-02-14',
    details: {
      daycare: {
        status: 'open',
        registration: {
          opensAt: new Date('2027-01-20T12:00:00'),
          closesAt: new Date('2027-02-05T23:59:00'),
          url: 'https://example.com',
        },
      },
    },
    attendance: { options: { o1: { label: 'École', order: 1 } }, responses: {} },
    ...fields,
  })
}

function keysAt (events, now) {
  return collectHomeItems(events, context(now)).map(item => `${item.key}:${item.priority}`)
}

describe('home items of a pedagogical day', () => {
  test('nothing a month before the sign-up opens', () => {
    expect(keysAt([pedagogicalDay()], '2026-12-15T10:00:00')).toEqual([])
  })

  test('an info line when the sign-up opens within two weeks', () => {
    expect(keysAt([pedagogicalDay()], '2027-01-10T10:00:00')).toEqual(['daycareSignup:info'])
  })

  test('an action while the sign-up is open, urgent in its last 48 hours', () => {
    expect(keysAt([pedagogicalDay()], '2027-01-25T10:00:00')).toEqual(['daycareSignup:action'])
    expect(keysAt([pedagogicalDay()], '2027-02-04T10:00:00')).toEqual(['daycareSignup:urgent', 'noSchool:info'])
  })

  test('after the sign-up closes, still asks children with no answer, until the day', () => {
    const items = collectHomeItems([pedagogicalDay()], context('2027-02-10T10:00:00'))
    expect(items.map(i => i.key)).toEqual(['daycareSignup', 'noSchool'])
    expect(items[0].props).toEqual({ signup: null, unansweredChildIds: ['stu_1', 'stu_2'] })
  })

  test('gone once every child has an answer and the sign-up is closed; "Pas d\'école" stays', () => {
    const event = pedagogicalDay({
      attendance: {
        options: { o1: { label: 'École', order: 1 } },
        responses: { stu_1: { option: 'o1' }, stu_2: { option: NOT_GOING } },
      },
    })
    expect(keysAt([event], '2027-02-10T10:00:00')).toEqual(['noSchool:info'])
  })

  test('children are not asked where they go when the daycare is closed or not announced', () => {
    for (const status of ['closed', undefined]) {
      const event = pedagogicalDay({ details: { daycare: { status } } })
      expect(keysAt([event], '2027-02-10T10:00:00')).toEqual(['noSchool:info'])
    }
  })

  test('a daycare status other than open or closed reads as not announced', () => {
    for (const status of ['unknown', undefined]) {
      expect(pedagogicalDay({ details: { daycare: { status } } }).details.daycare.status).toBeNull()
    }
  })

  test('✕ hides one item and keeps the other', () => {
    const event = pedagogicalDay({ dismissed: { parent_1: { daycareSignup: new Date() } } })
    expect(keysAt([event], '2027-02-10T10:00:00')).toEqual(['noSchool:info'])
  })

  test('nothing once the day has passed, or when it is cancelled', () => {
    expect(keysAt([pedagogicalDay()], '2027-02-15T10:00:00')).toEqual([])
    expect(keysAt([pedagogicalDay({ status: 'cancelled' })], '2027-02-10T10:00:00')).toEqual([])
  })
})

describe('collectHomeItems', () => {
  test('sorts by priority, then due date', () => {
    const holiday = new EventDTO({ id: 'h', type: 'holiday', startDate: '2027-02-03' })
    const unknown = new EventDTO({ id: 'u', type: 'bakeSale', startDate: '2027-02-02' })
    const items = collectHomeItems([holiday, unknown, pedagogicalDay()], context('2027-02-01T10:00:00'))
    expect(items.map(i => `${i.event.id}:${i.key}`)).toEqual(['e1:daycareSignup', 'u:event', 'h:noSchool', 'e1:noSchool'])
  })
})

describe('fieldLabel', () => {
  test('the longest labelled part of the path', () => {
    expect(fieldLabel('pedagogicalDay', ['details', 'daycare', 'registration', 'closesAt'])).toBe('events.field.daycareRegistration')
    expect(fieldLabel('pedagogicalDay', ['attendance', 'responses', 'stu_1'])).toBe('events.field.attendanceResponses')
    expect(fieldLabel('bakeSale', ['details', 'tables'])).toBeNull()
  })
})

describe('home items of a class activity', () => {
  const family = [{ id: 'stu_1', fullName: 'Alice Belo', level: 3, className: 'C' }]

  function classActivity (fields = {}) {
    return new EventDTO({
      id: 'ca',
      type: 'classActivity',
      startDate: '2027-03-10',
      audience: { type: 'class', ids: ['C'] },
      createdBy: { uid: 'uid_creator' },
      needs: { n1: { kind: 'people', label: 'Accompagner au musée', quantity: 2, order: 1, commitments: {} } },
      ...fields,
    })
  }

  function itemsFor (event, { parentId = 'parent_1', uid = 'uid_1', kids = family, now = '2027-03-01T10:00:00', committees = new Set() } = {}) {
    return collectHomeItems([event], { parentId, uid, children: kids, committees, now: new Date(now), today: now.slice(0, 10) })
      .map(item => `${item.key}:${item.priority}`)
  }

  const signedUp = who => ({ who: { type: 'parent', id: who, name: who }, quantity: 1 })

  test('help wanted for families in the audience, weeks ahead', () => {
    expect(itemsFor(classActivity(), { now: '2027-01-20T10:00:00' })).toEqual(['helpWanted:action'])
  })

  test('nothing for families outside the audience', () => {
    const otherClass = [{ id: 'stu_9', level: 3, className: 'D' }]
    expect(itemsFor(classActivity(), { kids: otherClass })).toEqual([])
    const byLevel = classActivity({ audience: { type: 'level', ids: [3] } })
    expect(itemsFor(byLevel, { kids: otherClass })).toEqual(['helpWanted:action'])
  })

  test('once the needs are filled, nothing is left to do: the activity stays on the calendar only', () => {
    const full = classActivity({
      needs: { n1: { quantity: 2, commitments: { p2: signedUp('p2'), p3: signedUp('p3') } } },
    })
    expect(itemsFor(full)).toEqual([])
  })

  test('the library asks no family: its committee members are asked in the coming days; its volunteers see their slot', () => {
    const library = classActivity({ type: 'library' })
    expect(itemsFor(library)).toEqual([])
    expect(itemsFor(library, { uid: 'uid_creator' })).toEqual([])
    expect(itemsFor(library, { committees: new Set(['bibliothèque']) })).toEqual(['helpWanted:action'])
    expect(itemsFor(library, { committees: new Set(['bibliothèque']), now: '2026-12-01T10:00:00' })).toEqual([])
    const taken = classActivity({ type: 'library', needs: { n1: { quantity: 1, commitments: { parent_1: signedUp('parent_1') } } } })
    expect(itemsFor(taken)).toEqual(['volunteering:info'])
  })

  test('ateliers and matinées ask the audience, their creator included', () => {
    expect(itemsFor(classActivity({ type: 'workshop', audience: { type: 'all', ids: [] } }), { kids: [] })).toEqual(['helpWanted:action'])
    expect(itemsFor(classActivity({ type: 'parentMorning' }), { uid: 'uid_creator' })).toEqual(['helpWanted:action'])
  })

  test('a volunteer sees their sign-up, even once the event is cancelled', () => {
    const needs = { n1: { quantity: 2, commitments: { parent_1: signedUp('parent_1') } } }
    expect(itemsFor(classActivity({ needs }))).toEqual(['volunteering:info'])
    expect(itemsFor(classActivity({ needs, status: 'cancelled' }))).toEqual(['volunteering:info'])
    expect(itemsFor(classActivity({ status: 'cancelled' }))).toEqual([])
  })

  test('its creator sees how the needs stand, wherever their children are', () => {
    expect(itemsFor(classActivity(), { uid: 'uid_creator', kids: [] })).toEqual(['myRequest:info'])
  })

  test('nothing once the day has passed', () => {
    expect(itemsFor(classActivity(), { now: '2027-03-11T10:00:00' })).toEqual([])
  })
})

describe('needs', () => {
  test('counts commitments and keeps what it does not know', () => {
    const event = new EventDTO({
      type: 'classActivity',
      startDate: '2027-03-10',
      needs: {
        n2: { label: 'Retour', quantity: 1, order: 2 },
        n1: { label: 'Aller', quantity: 2, order: 1, commitments: { a: { quantity: 1 }, b: {} }, future: 'kept' },
      },
    })
    expect(event.needsList.map(need => [need.id, need.filled, need.quantity])).toEqual([['n1', 2, 2], ['n2', 0, 1]])
    expect(event.toFirestore().needs.n1.future).toBe('kept')
    expect(event.committedNeeds('a').map(need => need.id)).toEqual(['n1'])
  })

  test('a class or grade audience needs at least one; times must be in order', () => {
    const errorsOf = fields => new EventDTO({ type: 'classActivity', startDate: '2027-03-10', ...fields }).getValidationErrors()
    expect(errorsOf({ audience: { type: 'class', ids: [] } })).toEqual(['events.error.audience'])
    expect(errorsOf({ details: { startTime: '11:00', endTime: '09:00' } })).toEqual(['events.error.times'])
    expect(errorsOf({ needs: { n1: { startTime: '11:00', endTime: '10:00' } } })).toEqual(['events.error.needTimes'])
    expect(errorsOf({})).toEqual([])
  })
})

describe('first and last day of school', () => {
  const day = (type, startDate, status) => new EventDTO({ id: type, type, startDate, status })
  const itemsOn = (event, today) => collectHomeItems([event], { parentId: 'p', children: [], now: new Date(`${today}T10:00:00`), today })
    .map(item => item.key)

  test('on everyone\'s card in the two weeks before, until the day itself', () => {
    const first = day('firstDay', '2026-08-27')
    expect(itemsOn(first, '2026-08-10')).toEqual([])
    expect(itemsOn(first, '2026-08-20')).toEqual(['schoolDay'])
    expect(itemsOn(first, '2026-08-27')).toEqual(['schoolDay'])
    expect(itemsOn(first, '2026-08-28')).toEqual([])
  })

  test('read from the calendar, a cancelled one left out', () => {
    expect(schoolDays([day('firstDay', '2026-08-27'), day('lastDay', '2027-06-22')])).toEqual({ first: '2026-08-27', last: '2027-06-22' })
    expect(schoolDays([day('lastDay', '2027-06-22', 'cancelled')])).toEqual({ first: null, last: null })
  })
})
