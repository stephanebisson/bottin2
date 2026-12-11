#!/usr/bin/env node

/**
 * Check Addresses Script
 *
 * Lists the parents whose address does not follow the directory's pattern,
 * with the reasons. Without --fix, nothing is written.
 *
 *   [<number>, ][<street type> ]<street name>[, app. <unit>]
 *
 * The number is optional: parents may share only their street. So is the
 * street type: it is not guessed when missing ("2033, Galt").
 *
 *   4826, av. Harvard
 *   5165, ch. de la Côte Saint-Antoine
 *   6540, rue Duncan
 *   5781, rue Sherbrooke O, app. 3
 *   rue Duncan
 *
 * With --fix, the addresses whose problems can all be fixed are rewritten:
 * spaces, the comma after the number, the street type's spelling and place,
 * the apartment, a unit written before the number and a lowercase street name.
 * The others (no street name, two units) are left to fix by hand.
 * Only the address changes; the syncParentDirectory function copies it to
 * /parentDirectory.
 *
 * Usage:
 *   pnpm parents:check-addresses:dev
 *   pnpm parents:check-addresses:dev:fix:dry-run
 *   pnpm parents:check-addresses:dev:fix
 *   pnpm parents:check-addresses:prod
 *   pnpm parents:check-addresses:prod:fix:dry-run
 *   pnpm parents:check-addresses:prod:fix
 *
 * Options:
 *   --fix      Rewrite the addresses that can be fixed
 *   --dry-run  With --fix, list the changes without writing anything
 */

import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'
import { cert, deleteApp, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { ParentDTO } from '../src/dto/ParentDTO.js'
import { normalizeText } from '../src/utils/search.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const ENV = process.env.NODE_ENV || 'development'
const FIX = process.argv.includes('--fix')
const DRY_RUN = process.argv.includes('--dry-run')

console.log(`🔧 Environment: ${ENV}`)
if (FIX && DRY_RUN) {
  console.log('🔍 DRY RUN MODE - No data will be written\n')
}

/**
 * Street types as written in an address, and the spellings that should be replaced by them
 */
const STREET_TYPES = {
  'av.': ['av', 'ave', 'ave.', 'avenue'],
  'boul.': ['boul', 'blvd', 'blvd.', 'boulevard'],
  'ch.': ['ch', 'chemin'],
  'rue': ['street', 'st', 'st.'],
  'place': ['pl', 'pl.'],
  'croiss.': ['croiss', 'croissant', 'crescent', 'cres', 'cres.'],
  'terr.': ['terr', 'terrasse'],
  'côte': [],
  'montée': [],
  'allée': [],
  'square': [],
}

/** Normalized spelling → street type it stands for, e.g. "avenue" → "av." */
const STREET_TYPE_BY_SPELLING = new Map(
  Object.entries(STREET_TYPES).flatMap(([type, variants]) =>
    [type, ...variants].map(spelling => [normalizeText(spelling), type])),
)

/** Words that may precede a street name in lowercase: "av. de Melrose", "av. d'Oxford" */
const NAME_PARTICLES = new Set(['de', 'du', 'des', 'la', 'le', 'les'])

/**
 * Initialize Firebase Admin: service account in production, emulator otherwise
 */
function initializeFirebase () {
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

    const app = initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.project_id,
    })

    console.log(`🏭 Connected to production project: ${serviceAccount.project_id}`)
    return app
  }

  process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080'

  const app = initializeApp({
    projectId: 'bottin2-3b41d',
  })

  console.log('🧪 Connected to local emulator')
  return app
}

/**
 * Prompt user for confirmation
 */
function askQuestion (query) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })

  return new Promise(resolve => {
    rl.question(query, answer => {
      rl.close()
      resolve(answer)
    })
  })
}

/**
 * The street type a word stands for ("Avenue" → "av."), or null when it is not one
 */
function streetTypeOf (word) {
  return STREET_TYPE_BY_SPELLING.get(normalizeText(word)) || null
}

/**
 * Checks an address against "[<number>, ][<street type> ]<street name>[, app. <unit>]".
 * Returns why it does not follow it (empty when it does) and the address written
 * that way, or null when some problem can't be fixed automatically.
 */
function analyzeAddress (address) {
  const problems = []
  let fixable = true

  if (/\s{2,}/.test(address)) {
    problems.push('double spaces')
  }

  let rest = address.replace(/\s+/g, ' ')

  // Civic number, with a unit in front of it ("204-2200") or not. It is optional:
  // parents may share only their street.
  const unitFirst = rest.match(/^(\w+)\s*-\s*(\d+[a-z]?\b)/i)
  const number = unitFirst || rest.match(/^\d+[a-z]?\b/i)
  const civicNumber = unitFirst ? unitFirst[2] : number?.[0]
  let unit = unitFirst?.[1] || null
  if (unitFirst) {
    problems.push(`unit before the number (write "${unitFirst[2]}, …, app. ${unitFirst[1]}")`)
  }
  if (number) {
    rest = rest.slice(number[0].length)
    if (rest.startsWith(',')) {
      rest = rest.slice(1)
    } else {
      problems.push('no comma after the number')
    }
  }
  rest = rest.trim()

  // Apartment at the end: ", app. 3"
  const apartment = rest.match(/,?\s*\b(app|apt|appartement|apartment|unit|unité|suite)\b\.?\s*(?:#\s*)?(\w+)$/i)
    || rest.match(/,?\s*#\s*(\w+)$/)
  if (apartment) {
    const apartmentUnit = apartment.at(-1)
    if (apartment[0] !== `, app. ${apartmentUnit}`) {
      problems.push(`apartment should be written ", app. ${apartmentUnit}"`)
    }
    if (unit && unit !== apartmentUnit) {
      problems.push(`two units ("${unit}" and "${apartmentUnit}")`)
      fixable = false
    }
    unit = apartmentUnit
    rest = rest.slice(0, apartment.index).trim()
  }

  // Street type, then street name
  const words = rest.split(' ').filter(Boolean)
  const firstType = words.length > 0 ? streetTypeOf(words[0]) : null
  const lastType = words.length > 1 ? streetTypeOf(words.at(-1)) : null

  const streetType = firstType || lastType
  let nameWords = words
  if (firstType) {
    if (words[0] !== firstType) {
      problems.push(`street type "${words[0]}" should be "${firstType}"`)
    }
    nameWords = words.slice(1)
  } else if (lastType) {
    problems.push(`street type after the name (write "${lastType} ${words.slice(0, -1).join(' ')}")`)
    nameWords = words.slice(0, -1)
  }

  if (nameWords.length === 0) {
    problems.push('no street name')
    fixable = false
  } else {
    const index = nameWords.findIndex(word => !NAME_PARTICLES.has(word) && !/^[dl]['’]$/.test(word))
    const significant = nameWords[index] || ''
    const elision = significant.match(/^[dl]['’]/)?.[0] || ''
    const firstLetter = significant.charAt(elision.length)
    if (firstLetter && firstLetter !== firstLetter.toUpperCase()) {
      problems.push('street name not capitalized')
      nameWords = nameWords.with(index, elision + firstLetter.toUpperCase() + significant.slice(elision.length + 1))
    }
  }

  if (problems.length === 0) {
    return { problems, fixed: address }
  }
  if (!fixable) {
    return { problems, fixed: null }
  }

  const fixed = [
    civicNumber && `${civicNumber}, `,
    [streetType, ...nameWords].filter(Boolean).join(' '),
    unit && `, app. ${unit}`,
  ].filter(Boolean).join('')

  // Only a fix that follows the pattern itself
  return { problems, fixed: analyzeAddress(fixed).problems.length === 0 ? fixed : null }
}

async function checkAddresses () {
  const app = initializeFirebase()
  const db = getFirestore(app)

  try {
    console.log('📥 Fetching parents...')
    const snapshot = await db.collection('parents').get()

    // The stored address, not the DTO's: the DTO drops an address that is not a string
    const parents = snapshot.docs.map(doc => ({
      doc,
      parent: new ParentDTO({ id: doc.id, ...doc.data() }),
      address: String(doc.data().address ?? '').trim(),
    }))
    const withAddress = parents.filter(({ address }) => address)

    const nonConforming = withAddress
      .map(entry => ({ ...entry, ...analyzeAddress(entry.address) }))
      .filter(({ problems }) => problems.length > 0)
      .toSorted((a, b) => a.address.localeCompare(b.address, 'fr'))

    console.log(`\n${withAddress.length} of ${parents.length} parents have an address`)

    if (nonConforming.length === 0) {
      console.log('\n✅ Every address follows "[<number>, ][<street type> ]<street name>"')
      return
    }

    const toFix = nonConforming.filter(({ fixed }) => fixed)
    const byHand = nonConforming.filter(({ fixed }) => !fixed)

    console.log(`\n📋 ${nonConforming.length} addresses do not follow "[<number>, ][<street type> ]<street name>"`)

    if (toFix.length > 0) {
      console.log(`\n🔧 ${toFix.length} can be fixed:\n`)
      for (const { parent, address, fixed, problems } of toFix) {
        console.log(`   - ${parent.fullName}: "${address}" → "${fixed}"`)
        for (const problem of problems) {
          console.log(`       · ${problem}`)
        }
      }
    }

    if (byHand.length > 0) {
      console.log(`\n✋ ${byHand.length} to fix by hand:\n`)
      for (const { parent, address, problems } of byHand) {
        console.log(`   - ${parent.fullName}: "${address}"`)
        for (const problem of problems) {
          console.log(`       · ${problem}`)
        }
      }
    }

    const counts = new Map()
    for (const { problems } of nonConforming) {
      for (const problem of problems) {
        // Group "street type "Avenue" should be "av."" and the like under their kind
        const kind = problem.replace(/".*$/, '').replace(/\(.*$/, '').trim()
        counts.set(kind, (counts.get(kind) || 0) + 1)
      }
    }
    console.log('\n📊 By problem:')
    for (const [kind, count] of [...counts].toSorted((a, b) => b[1] - a[1])) {
      console.log(`   ${String(count).padStart(4)}  ${kind}`)
    }

    if (toFix.length === 0) {
      return
    }
    if (!FIX) {
      console.log('\nRun with --fix to fix them')
      return
    }
    if (DRY_RUN) {
      console.log('\nRun without --dry-run to fix them')
      return
    }

    if (ENV === 'production') {
      console.log(`\n⚠️  WARNING: You are about to update ${toFix.length} parents in PRODUCTION!`)
      const answer = await askQuestion('\nType "UPDATE" to continue: ')

      if (answer !== 'UPDATE') {
        throw new Error('Update cancelled')
      }
    }

    const writer = db.bulkWriter()
    for (const { doc, parent, fixed } of toFix) {
      // Through the DTO, so the address is sanitized like any other parent write
      writer.update(doc.ref, { address: parent.withUpdates({ address: fixed }).address, updatedAt: new Date() })
    }
    await writer.close()

    console.log(`\n✅ Fixed ${toFix.length} addresses`)
  } finally {
    await deleteApp(app)
  }
}

checkAddresses().catch(error => {
  console.error('\n❌ Checking the addresses failed:', error.message)
  process.exit(1)
})
