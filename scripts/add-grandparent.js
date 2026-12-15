#!/usr/bin/env node

/**
 * Add Grandparent Script
 *
 * Adds a grandparent to a committee. Grandparents have no record of their own:
 * their name, email and phone are stored on the committee's member document
 * (committees/{committeeId}/members/{auto-id}, member_type 'grandparent'),
 * written by CommitteeDTO.memberToFirestore like the committee edit dialog does.
 *
 * Asks for the committee, role, first name, last name, email and phone (optional),
 * shows the document to write and asks for confirmation.
 * Refuses an email that is already a grandparent on that committee, and warns
 * when the email belongs to a parent or a staff member.
 *
 * Usage:
 *   pnpm committee:grandparent:dev
 *   pnpm committee:grandparent:dev:dry-run
 *   pnpm committee:grandparent:prod:dry-run
 *   pnpm committee:grandparent:prod
 *   NODE_ENV=production node scripts/add-grandparent.js [--dry-run]
 *
 * Options:
 *   --dry-run  Ask everything and show the document, without writing it
 */

import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'
import { cert, deleteApp, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getCommitteeRoles, STUDENT_MEMBER_ROLE } from '../src/config/committees.js'
import { CommitteeDTO } from '../src/dto/CommitteeDTO.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const ENV = process.env.NODE_ENV || 'development'
const DRY_RUN = process.argv.includes('--dry-run')

const EMAIL_PATTERN = /^[^\s@]+@[^\s.@]+(?:\.[^\s.@]+)+$/

console.log(`🔧 Environment: ${ENV}`)
if (DRY_RUN) {
  console.log('🔍 DRY RUN MODE - Nothing will be written\n')
}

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

    console.log(`🏭 Connected to production project: ${serviceAccount.project_id}\n`)
    return app
  }

  process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080'

  const app = initializeApp({
    projectId: 'bottin2-3b41d',
  })

  console.log('🧪 Connected to local emulator\n')
  return app
}

/**
 * Line-by-line questions that work typed or piped (readline's question() drops piped lines)
 */
function createPrompter () {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY })
  const lines = rl[Symbol.asyncIterator]()
  return {
    async question (query) {
      process.stdout.write(query)
      const { value, done } = await lines.next()
      if (done) {
        throw new Error('Cancelled (no more input)')
      }
      if (!process.stdin.isTTY) {
        console.log(value)
      }
      return value
    },
    close: () => rl.close(),
  }
}

/**
 * Ask until the answer is valid: validate returns the value to keep, or throws with the reason
 */
async function ask (rl, question, validate) {
  for (;;) {
    const answer = (await rl.question(question)).trim()
    try {
      return validate(answer)
    } catch (error) {
      console.log(`   ⚠️  ${error.message}`)
    }
  }
}

function required (label) {
  return answer => {
    if (!answer) {
      throw new Error(`${label} is required`)
    }
    return answer
  }
}

/**
 * Show a numbered list and ask for a number
 */
async function choose (rl, label, items) {
  console.log(`\n${label}:`)
  for (const [index, item] of items.entries()) {
    console.log(`  ${String(index + 1).padStart(2)}. ${item}`)
  }
  return ask(rl, `${label} (1-${items.length}): `, answer => {
    const index = Number(answer) - 1
    if (!Number.isInteger(index) || index < 0 || index >= items.length) {
      throw new Error(`Enter a number from 1 to ${items.length}`)
    }
    return items[index]
  })
}

function formatPhone (digits) {
  return digits ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` : '(none)'
}

async function addGrandparent () {
  const app = initializeFirebase()
  const db = getFirestore(app)
  const rl = createPrompter()

  try {
    const committeesSnapshot = await db.collection('committees').get()
    const committees = committeesSnapshot.docs
      .map(doc => ({ id: doc.id, name: doc.get('name') || doc.id }))
      .toSorted((a, b) => a.name.localeCompare(b.name))
    if (committees.length === 0) {
      throw new Error('No committees found')
    }

    const committeeName = await choose(rl, 'Committee', committees.map(c => c.name))
    const committee = committees.find(c => c.name === committeeName)

    // Students' role is only for students
    const roles = getCommitteeRoles(committee.id).filter(role => role !== STUDENT_MEMBER_ROLE)
    const role = await choose(rl, 'Role', roles)

    console.log()
    const firstName = await ask(rl, 'First name: ', required('First name'))
    const lastName = await ask(rl, 'Last name: ', required('Last name'))
    const email = await ask(rl, 'Email: ', answer => {
      const value = answer.toLowerCase()
      if (!EMAIL_PATTERN.test(value)) {
        throw new Error('Enter a valid email address')
      }
      return value
    })
    const phone = await ask(rl, 'Phone (optional, Enter to skip): ', answer => {
      const digits = answer.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')
      if (digits && digits.length !== 10) {
        throw new Error('Enter a 10-digit phone number, or nothing')
      }
      return digits
    })

    // Already a grandparent on this committee: refuse
    const membersRef = db.collection('committees').doc(committee.id).collection('members')
    const duplicate = await membersRef
      .where('member_type', '==', 'grandparent')
      .where('email', '==', email)
      .limit(1)
      .get()
    if (!duplicate.empty) {
      throw new Error(`${email} is already a grandparent on ${committee.name} (member ${duplicate.docs[0].id})`)
    }

    // A parent or staff member should be added as such, from the committee edit dialog
    const [parentMatch, staffMatch] = await Promise.all([
      db.collection('parents').where('email', '==', email).limit(1).get(),
      db.collection('staff').where('email', '==', email).limit(1).get(),
    ])
    if (!parentMatch.empty || !staffMatch.empty) {
      const who = parentMatch.empty ? 'a staff member' : 'a parent'
      console.log(`\n⚠️  ${email} belongs to ${who}: add them from the committee edit dialog instead.`)
      const answer = await rl.question('Add as a grandparent anyway? (y/N): ')
      if (answer.trim().toLowerCase() !== 'y') {
        throw new Error('Cancelled')
      }
    }

    const member = CommitteeDTO.memberToFirestore({
      role,
      member_type: 'grandparent',
      first_name: firstName,
      last_name: lastName,
      email,
      phone,
    })

    console.log(`\n📋 To add to ${committee.name} (committees/${committee.id}/members/<auto-id>):`)
    console.log(`   Name:  ${member.first_name} ${member.last_name}`)
    console.log(`   Role:  ${member.role}`)
    console.log(`   Email: ${member.email}`)
    console.log(`   Phone: ${formatPhone(member.phone)}`)
    console.log(`   Document: ${JSON.stringify(member)}`)

    if (DRY_RUN) {
      console.log('\n✅ Dry run completed! Nothing was written')
      console.log('Run without --dry-run to add this grandparent')
      return
    }

    if (ENV === 'production') {
      console.log('\n⚠️  WARNING: You are about to write to PRODUCTION!')
      const answer = await rl.question('Type "ADD" to continue: ')
      if (answer.trim() !== 'ADD') {
        throw new Error('Cancelled')
      }
    } else {
      const answer = await rl.question('\nAdd this grandparent? (y/N): ')
      if (answer.trim().toLowerCase() !== 'y') {
        throw new Error('Cancelled')
      }
    }

    const ref = await membersRef.add(member)
    console.log(`\n✅ Added ${member.first_name} ${member.last_name} to ${committee.name} (member ${ref.id})`)
  } finally {
    rl.close()
    await deleteApp(app)
  }
}

addGrandparent().catch(error => {
  console.error(`\n❌ ${error.message}`)
  process.exit(1)
})
