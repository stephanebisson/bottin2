import { describe, expect, test } from 'vitest'
import { CommitteeDTO } from './CommitteeDTO.js'

describe('CommitteeDTO', () => {
  describe('grandparent members', () => {
    const grandparent = {
      memberId: 'abc123',
      role: 'Membre',
      member_type: 'grandparent',
      first_name: ' Claude ',
      last_name: 'Grandmaison',
      email: 'Claude@Example.com',
      phone: '(514) 555-1234',
    }

    test('keep their name and email, stored on the member document', () => {
      const dto = new CommitteeDTO({ name: 'Bazar', members: [grandparent] })
      expect(dto.members[0]).toMatchObject({
        memberId: 'abc123',
        role: 'Membre',
        member_type: 'grandparent',
        first_name: 'Claude',
        last_name: 'Grandmaison',
        email: 'claude@example.com',
        phone: '5145551234',
      })
    })

    test('are written with their name and email', () => {
      expect(CommitteeDTO.memberToFirestore(grandparent)).toEqual({
        role: 'Membre',
        member_type: 'grandparent',
        first_name: 'Claude',
        last_name: 'Grandmaison',
        email: 'claude@example.com',
        phone: '5145551234',
      })
    })

    test('are grouped with the parents', () => {
      const dto = new CommitteeDTO({
        name: 'Bazar',
        members: [grandparent, { memberId: 'p1', role: 'Membre', member_type: 'parent' }, { memberId: 's1', role: 'Membre', member_type: 'staff' }],
      })
      expect(dto.parentMembers.map(m => m.memberId)).toEqual(['abc123', 'p1'])
      expect(dto.hasMixedMemberTypes).toBe(true)
    })
  })

  test('other members are written with only their role and type', () => {
    expect(CommitteeDTO.memberToFirestore({ role: 'Membre', member_type: 'parent', email: 'a@b.c', first_name: 'X' }))
      .toEqual({ role: 'Membre', member_type: 'parent' })
  })
})
