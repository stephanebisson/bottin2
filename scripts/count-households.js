#!/usr/bin/env node

/**
 * Household Count Script
 *
 * Counts how many printed directories to order: one per household. Read-only:
 * it never writes to Firestore.
 *
 * - A family is the students who share a parent (same grouping as the families page)
 * - A family whose parents live at different addresses counts once per address
 * - A family with no address on file counts as one household
 *
 * Addresses are compared ignoring accents, capital letters, spaces and
 * punctuation. Families counted at several addresses are listed so an admin can
 * spot the same address written two ways ("Sherbrooke O" / "Sherbrooke Ouest")
 * and fix it in the app.
 *
 * Usage:
 *   pnpm households:count:prod
 *   pnpm households:count:dev
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { ParentDTO } from '../src/dto/ParentDTO.js'
import { StudentDTO } from '../src/dto/StudentDTO.js'
import { normalizeText } from '../src/utils/search.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const ENV = process.env.NODE_ENV || 'development'

console.log(`🔧 Environment: ${ENV}`)

/**
 * Initialize Firebase Admin: service account in production, emulator otherwise
 */
function initializeFirebase () {
  let app
  if (ENV === 'production') {
    const serviceAccountPath = path.join(__dirname, '..', 'credentials', 'firebase-service-account.json')

    if (!fs.existsSync(serviceAccountPath)) {
      const errorMsg = [
        '❌ Error: firebase-service-account.json not found!',
        'Please download your service account key from Firebase Console:',
        'Project Settings > Service Accounts > Generate New Private Key',
        `Save it as: ${serviceAccountPath}`,
      ].join('\n')
      throw new Error(errorMsg)
    }

    const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'))

    app = initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.project_id,
    })

    console.log(`✅ Connected to production project: ${serviceAccount.project_id}`)
  } else {
    process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080'

    app = initializeApp({
      projectId: 'bottin2-3b41d',
    })

    console.log('✅ Connected to local emulator')
  }

  return getFirestore(app)
}

/**
 * Address reduced to letters and digits, without accents, for comparison
 */
function addressKey (address) {
  return normalizeText(address).replace(/[^a-z0-9]/g, '')
}

/**
 * Group students into families: students who share a parent, directly or
 * through a sibling, are in the same family
 */
function groupFamilies (students) {
  const root = new Map()
  const find = key => {
    while (root.get(key) !== key) {
      key = root.get(key)
    }
    return key
  }
  const add = key => {
    if (!root.has(key)) {
      root.set(key, key)
    }
  }

  for (const student of students) {
    add(`student:${student.id}`)
    for (const parentId of student.parentIds) {
      add(`parent:${parentId}`)
      root.set(find(`parent:${parentId}`), find(`student:${student.id}`))
    }
  }

  const families = new Map()
  for (const student of students) {
    const key = find(`student:${student.id}`)
    if (!families.has(key)) {
      families.set(key, [])
    }
    families.get(key).push(student)
  }
  return [...families.values()]
}

/**
 * Households of each family: one per distinct parent address, at least one
 */
function countHouseholds (students, parents) {
  const parentsById = new Map(parents.map(parent => [parent.id, parent]))
  const families = groupFamilies(students).map(familyStudents => {
    const parentIds = [...new Set(familyStudents.flatMap(student => student.parentIds))]
    const familyParents = parentIds.map(id => parentsById.get(id)).filter(Boolean)
    const addresses = new Set(familyParents.map(parent => addressKey(parent.address)).filter(Boolean))
    return {
      students: familyStudents,
      parents: familyParents,
      addressCount: addresses.size,
      households: Math.max(1, addresses.size),
    }
  })

  return {
    families,
    households: families.reduce((sum, family) => sum + family.households, 0),
  }
}

async function countHouseholdsInFirestore () {
  try {
    const db = initializeFirebase()

    const [studentsSnapshot, parentsSnapshot] = await Promise.all([
      db.collection('students').get(),
      db.collection('parents').get(),
    ])

    const students = studentsSnapshot.docs.map(doc => new StudentDTO({ id: doc.id, ...doc.data() }))
    const parents = parentsSnapshot.docs.map(doc => new ParentDTO({ id: doc.id, ...doc.data() }))

    const { families, households } = countHouseholds(students, parents)
    const studentNames = family => family.students.map(student => student.fullName).join(', ')

    const severalAddresses = families.filter(family => family.addressCount > 1)
    if (severalAddresses.length > 0) {
      console.log(`\n🏠 Families with parents at several addresses (${severalAddresses.length}):`)
      for (const family of severalAddresses) {
        console.log(`\n  ${studentNames(family)}`)
        for (const parent of family.parents) {
          console.log(`    ${parent.fullName}: ${parent.fullAddress || '—'}`)
        }
      }
    }

    const noAddress = families.filter(family => family.addressCount === 0)
    if (noAddress.length > 0) {
      console.log(`\n❓ Families with no address on file, counted as one household (${noAddress.length}):`)
      for (const family of noAddress) {
        console.log(`  ${studentNames(family)} (${family.parents.length} parent${family.parents.length === 1 ? '' : 's'})`)
      }
    }

    console.log('\n📊 Summary')
    console.log(`  Students: ${students.length}`)
    console.log(`  Parents: ${parents.length}`)
    console.log(`  Families: ${families.length}`)
    console.log(`  Extra households (parents at several addresses): ${households - families.length}`)
    console.log(`\n✅ Households: ${households}`)
  } catch (error) {
    console.error('\n💥 Count failed:', error.message)
    process.exit(1)
  }
}

countHouseholdsInFirestore()
  .then(() => process.exit(0))
  .catch(error => {
    console.error('Script failed:', error)
    process.exit(1)
  })
