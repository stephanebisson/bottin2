import { beforeEach, describe, expect, test, vi } from 'vitest'
import { authMiddleware } from './auth.js'

const authStore = {}
vi.mock('@/stores/auth', () => ({ useAuthStore: () => authStore }))

function setAuth ({ authenticated = false, verified = false, admin = false, adminAfterRefresh = admin, adminMode = true } = {}) {
  Object.assign(authStore, {
    isInitialized: true,
    isAuthenticated: authenticated,
    isEmailVerified: verified,
    hasAdminAccess: admin,
    adminMode,
    initializeAuth: vi.fn(),
    refreshAdminStatus: vi.fn(async () => {
      authStore.hasAdminAccess = adminAfterRefresh
    }),
  })
  // Like the store: the claim and the switch together
  Object.defineProperty(authStore, 'isAdmin', {
    configurable: true,
    get: () => authStore.hasAdminAccess && authStore.adminMode,
  })
}

const route = (fullPath, query = {}) => ({ path: fullPath.split('?', 1)[0], fullPath, query })

// Guards return the navigation result: undefined proceeds, a location redirects
describe('authMiddleware', () => {
  beforeEach(() => setAuth())

  describe('requireAuth', () => {
    test('signed out: redirects to /auth, keeping the destination', async () => {
      expect(await authMiddleware.requireAuth(route('/classes?x=1'))).toEqual({ path: '/auth', query: { redirect: '/classes?x=1' } })
    })

    test('signed in, email not verified: redirects to the verification page', async () => {
      setAuth({ authenticated: true })
      expect(await authMiddleware.requireAuth(route('/classes'))).toBe('/email-verification-required?blocked=true')
    })

    test('signed in and verified: proceeds', async () => {
      setAuth({ authenticated: true, verified: true })
      expect(await authMiddleware.requireAuth(route('/classes'))).toBeUndefined()
    })

    test('waits for auth to initialize', async () => {
      setAuth({ authenticated: true, verified: true })
      authStore.isInitialized = false
      await authMiddleware.requireAuth(route('/'))
      expect(authStore.initializeAuth).toHaveBeenCalled()
    })
  })

  describe('requireAdmin', () => {
    test('signed out: redirects to /auth like requireAuth', async () => {
      expect(await authMiddleware.requireAdmin(route('/admin/parents'))).toEqual({ path: '/auth', query: { redirect: '/admin/parents' } })
    })

    test('not verified: redirects to the verification page', async () => {
      setAuth({ authenticated: true, admin: true })
      expect(await authMiddleware.requireAdmin(route('/admin/parents'))).toBe('/email-verification-required?blocked=true')
    })

    test('admin: proceeds without refreshing the token', async () => {
      setAuth({ authenticated: true, verified: true, admin: true })
      expect(await authMiddleware.requireAdmin(route('/admin/parents'))).toBeUndefined()
      expect(authStore.refreshAdminStatus).not.toHaveBeenCalled()
    })

    test('not admin: refreshes the token, then goes home', async () => {
      setAuth({ authenticated: true, verified: true })
      expect(await authMiddleware.requireAdmin(route('/admin/parents'))).toBe('/')
      expect(authStore.refreshAdminStatus).toHaveBeenCalledWith(true)
    })

    test('admin with admin mode off: goes home without refreshing the token', async () => {
      setAuth({ authenticated: true, verified: true, admin: true, adminMode: false })
      expect(await authMiddleware.requireAdmin(route('/admin/parents'))).toBe('/')
      expect(authStore.refreshAdminStatus).not.toHaveBeenCalled()
    })

    test('admin claim granted since sign-in: proceeds after the refresh', async () => {
      setAuth({ authenticated: true, verified: true, adminAfterRefresh: true })
      expect(await authMiddleware.requireAdmin(route('/admin/parents'))).toBeUndefined()
    })
  })

  describe('redirectIfAuth', () => {
    test('signed out: proceeds to the auth page', async () => {
      expect(await authMiddleware.redirectIfAuth(route('/auth'))).toBeUndefined()
    })

    test('signed in and verified: goes to the redirect query, or home', async () => {
      setAuth({ authenticated: true, verified: true })
      expect(await authMiddleware.redirectIfAuth(route('/auth?redirect=/staff', { redirect: '/staff' }))).toBe('/staff')
      expect(await authMiddleware.redirectIfAuth(route('/auth'))).toBe('/')
    })

    test('signed in: a redirect off the site goes home instead', async () => {
      setAuth({ authenticated: true, verified: true })
      expect(await authMiddleware.redirectIfAuth(route('/auth?redirect=//example.com', { redirect: '//example.com' }))).toBe('/')
    })

    test('signed in, not verified: stays on the auth page', async () => {
      setAuth({ authenticated: true })
      expect(await authMiddleware.redirectIfAuth(route('/auth'))).toBeUndefined()
    })

    test('action code links and the verified message stay on the auth page even when signed in', async () => {
      setAuth({ authenticated: true, verified: true })
      expect(await authMiddleware.redirectIfAuth(route('/auth', { mode: 'verifyEmail', oobCode: 'x' }))).toBeUndefined()
      expect(await authMiddleware.redirectIfAuth(route('/auth', { emailVerified: 'true' }))).toBeUndefined()
    })
  })

  describe('initializeAuth', () => {
    test('initializes once and swallows errors', async () => {
      authStore.isInitialized = false
      authStore.initializeAuth = vi.fn(async () => {
        throw new Error('offline')
      })
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      await expect(authMiddleware.initializeAuth()).resolves.toBeUndefined()
      expect(error).toHaveBeenCalled()
      error.mockRestore()
    })
  })
})
