/**
 * Committee Data Transfer Object
 * Handles data validation, transformation, and standardization for committee records
 * Members are stored in a subcollection: committees/{committeeId}/members/{memberId}
 */
import { STUDENT_MEMBER_ROLE } from '../config/committees.js'

export class CommitteeDTO {
  constructor (data = {}) {
    this.id = data.id || null
    this.name = this.sanitizeString(data.name)
    this.description = data.description ? this.sanitizeString(data.description) : ''
    this.email = data.email ? this.sanitizeString(data.email).toLowerCase() : ''
    this.phone = data.phone ? this.sanitizeString(data.phone) : ''
    this.url = data.url ? this.sanitizeString(data.url) : ''
    this.members = this.sanitizeMembers(data.members)

    // Metadata
    this.createdAt = data.createdAt || null
    this.updatedAt = data.updatedAt || null
    this.updatedBy = data.updatedBy || null
  }

  /**
   * Sanitize string input - trim and handle null/undefined
   */
  sanitizeString (value) {
    if (value === null || value === undefined) {
      return ''
    }
    return String(value).trim()
  }

  /**
   * Sanitize members array - ensure it's always a valid array of member objects
   * Each member has: memberId (the parent/staff/student ID), role, member_type
   * Email is NOT stored in the member document - it comes from parent/staff lookup
   * Students always have the student member role (older records say 'Membre')
   * Grandparents have no record of their own: their name, email and phone are stored on the member document
   */
  sanitizeMembers (members) {
    if (!Array.isArray(members)) {
      return []
    }

    return members
      .filter(member => member && typeof member === 'object')
      .map(member => {
        const memberType = this.sanitizeString(member.member_type).toLowerCase()
        return {
          memberId: this.sanitizeString(member.memberId), // Document ID (parent/staff ID)
          role: memberType === 'student' ? STUDENT_MEMBER_ROLE : this.sanitizeString(member.role),
          member_type: memberType,
          // Email may be added later during enrichment
          email: member.email ? this.sanitizeString(member.email).toLowerCase() : null,
          ...(memberType === 'grandparent' && {
            first_name: this.sanitizeString(member.first_name),
            last_name: this.sanitizeString(member.last_name),
            phone: this.sanitizeString(member.phone).replace(/\D/g, ''),
          }),
        }
      })
      .filter(member => member.memberId && member.memberId.length > 0)
  }

  /**
   * Validate required fields and data integrity
   */
  isValid () {
    return this.name.length > 0
  }

  /**
   * Get validation errors for debugging
   */
  getValidationErrors () {
    const errors = []
    if (!this.name) {
      errors.push('Committee name is required')
    }
    return errors
  }

  /**
   * Get member count
   */
  get memberCount () {
    return this.members.length
  }

  /**
   * Get parent members only (grandparents are grouped with the parents)
   */
  get parentMembers () {
    return this.members.filter(m => m.member_type === 'parent' || m.member_type === 'grandparent')
  }

  /**
   * Get staff members only
   */
  get staffMembers () {
    return this.members.filter(m => m.member_type === 'staff')
  }

  /**
   * Get student members only (fèves committee)
   */
  get studentMembers () {
    return this.members.filter(m => m.member_type === 'student')
  }

  /**
   * Check if committee has mixed member types
   */
  get hasMixedMemberTypes () {
    const hasParents = this.parentMembers.length > 0
    const hasStaff = this.members.some(m => m.member_type === 'staff')
    return hasParents && hasStaff
  }

  /**
   * Check if a member exists by member ID
   */
  hasMember (memberId) {
    if (!memberId || typeof memberId !== 'string') {
      return false
    }
    return this.members.some(m => m.memberId === memberId)
  }

  /**
   * Get member by member ID
   */
  getMemberById (memberId) {
    if (!memberId || typeof memberId !== 'string') {
      return null
    }
    return this.members.find(m => m.memberId === memberId) || null
  }

  /**
   * Transform data for Firestore storage (only the committee document, not members)
   * Members are stored in subcollection separately
   */
  toFirestore () {
    return {
      name: this.name,
      description: this.description,
      email: this.email,
      phone: this.phone,
      url: this.url,
      updatedAt: new Date(),
      createdAt: this.createdAt || new Date(),
    }
  }

  /**
   * Transform a single member for Firestore subcollection storage
   * Note: email is NOT stored in the member document - only in parent/staff collections
   * (except for grandparents, who have no record of their own: name, email and phone are stored here)
   */
  static memberToFirestore (member) {
    const memberType = member.member_type.toLowerCase()
    return {
      role: member.role,
      member_type: memberType,
      ...(memberType === 'grandparent' && {
        first_name: String(member.first_name ?? '').trim(),
        last_name: String(member.last_name ?? '').trim(),
        email: String(member.email ?? '').trim().toLowerCase(),
        phone: String(member.phone ?? '').replace(/\D/g, ''),
      }),
    }
  }

  /**
   * Create searchable text for full-text search capabilities
   */
  getSearchableText () {
    return [
      this.name,
      ...this.members.map(m => m.email).filter(Boolean),
      ...this.members.map(m => m.role),
    ].filter(text => text && String(text).trim().length > 0).join(' ').toLowerCase()
  }

  /**
   * Create a plain object for JSON serialization (useful for APIs)
   */
  toJSON () {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      email: this.email,
      phone: this.phone,
      url: this.url,
      members: this.members,
      memberCount: this.memberCount,
      parentMembers: this.parentMembers,
      staffMembers: this.staffMembers,
      studentMembers: this.studentMembers,
      hasMixedMemberTypes: this.hasMixedMemberTypes,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      updatedBy: this.updatedBy,
    }
  }

  /**
   * Create a copy of this DTO with updated fields
   */
  withUpdates (updates) {
    return new CommitteeDTO({
      ...this.toJSON(),
      ...updates,
    })
  }

  /**
   * Static factory method to create from Firestore document
   * Note: This only loads the committee document, not the members subcollection
   * Use CommitteeRepository.getById() to load members
   */
  static fromFirestore (doc, members = []) {
    if (!doc.exists()) {
      throw new Error('Document does not exist')
    }

    return new CommitteeDTO({
      id: doc.id,
      ...doc.data(),
      members,
    })
  }

  /**
   * Static factory method to create from Firestore document with members
   */
  static fromFirestoreWithMembers (doc, membersSnapshot) {
    if (!doc.exists()) {
      throw new Error('Document does not exist')
    }

    const members = membersSnapshot.docs.map(memberDoc => ({
      memberId: memberDoc.id,
      ...memberDoc.data(),
    }))

    return new CommitteeDTO({
      id: doc.id,
      ...doc.data(),
      members,
    })
  }

  /**
   * Static factory method to create multiple DTOs from Firestore snapshot
   */
  static fromFirestoreSnapshot (snapshot) {
    return snapshot.docs
      .map(doc => {
        try {
          return CommitteeDTO.fromFirestore(doc)
        } catch (error) {
          console.warn(`Failed to create CommitteeDTO from document ${doc.id}:`, error)
          return null
        }
      })
      .filter(dto => dto !== null && dto.isValid())
  }
}
