import { useAuthStore } from '@/stores/auth'
import { safeRedirectPath } from '@/utils/url'

/**
 * Authentication middleware for route protection
 */
export const authMiddleware = {
  /**
   * Middleware to require authentication
   * Redirects to auth page if user is not authenticated
   * Guards return the navigation result: undefined proceeds, a location redirects
   */
  requireAuth: async to => {
    const authStore = useAuthStore()

    // Wait for auth initialization if not already done
    if (!authStore.isInitialized) {
      await authStore.initializeAuth()
    }

    if (authStore.isAuthenticated) {
      // Check if email is verified
      if (!authStore.isEmailVerified) {
        return '/email-verification-required?blocked=true'
      }
      return // User is authenticated and verified, proceed
    }
    // User is not authenticated, redirect to auth page
    return {
      path: '/auth',
      query: { redirect: to.fullPath }, // Save intended destination
    }
  },

  /**
   * Middleware for admin pages: requireAuth, then the admin claim.
   * Non-admins, and admins with admin mode off, go to the home page.
   */
  requireAdmin: async to => {
    const authStore = useAuthStore()

    if (!authStore.isInitialized) {
      await authStore.initializeAuth()
    }

    if (!authStore.isAuthenticated || !authStore.isEmailVerified) {
      return authMiddleware.requireAuth(to)
    }

    // A claim granted since sign-in is only in a refreshed token
    if (!authStore.hasAdminAccess) {
      await authStore.refreshAdminStatus(true)
    }

    return authStore.isAdmin ? undefined : '/'
  },

  /**
   * Middleware to redirect authenticated users away from auth pages
   * Redirects to home if user is already authenticated
   */
  redirectIfAuth: async to => {
    const authStore = useAuthStore()

    // Wait for auth initialization if not already done
    if (!authStore.isInitialized) {
      await authStore.initializeAuth()
    }

    // Check if this is a Firebase action code link (email verification, password reset, etc.)
    const hasActionCode = to.query.mode && to.query.oobCode
    if (hasActionCode) {
      // Allow access to auth page to process the action code
      return
    }

    // Check if this is showing email verified success message
    const showingVerifiedSuccess = to.query.emailVerified === 'true'
    if (showingVerifiedSuccess) {
      // Allow access to show the success message
      return
    }

    if (authStore.isAuthenticated) {
      // Check if email is verified before redirecting
      if (!authStore.isEmailVerified) {
        // User is authenticated but email not verified - let them access auth page
        // (they might be trying to resend verification email)
        return
      }

      // User is authenticated, go to the intended page (the redirect query) or home
      return safeRedirectPath(to.query.redirect)
    }
    // User is not authenticated, proceed to auth page
  },

  /**
   * Global auth initialization middleware
   * Ensures auth state is initialized before any route navigation
   */
  initializeAuth: async () => {
    const authStore = useAuthStore()

    // Initialize auth state if not already done
    if (!authStore.isInitialized) {
      try {
        await authStore.initializeAuth()
      } catch (error) {
        console.error('Failed to initialize auth:', error)
      }
    }
  },
}

/**
 * Route configuration helper to add auth requirements
 */
export const routeConfig = {
  // Routes that require authentication (using paths instead of names)
  protected: [
    '/', // Home page
    '/students', // Students directory
    '/parents', // Parents directory
    '/families', // Families directory
    '/interests', // Parents by interest
    '/staff', // Staff directory
    '/classes', // Classes page
    '/committees', // Committees page
    '/profile', // User profile page
    '/profile/edit', // Signed-in parent edits their own information
    '/admin', // Admin page and all admin sub-pages
    '/calendar', // School calendar
  ],

  // Pages under these paths need sign-in too (one page per event)
  protectedPrefixes: [
    '/calendar/',
  ],

  // Routes that should redirect authenticated users
  public: [
    '/auth', // Authentication page
  ],

  // Routes that are completely public (no auth required)
  open: [
    '/update', // Parent update forms (with token)
    '/update-success', // Update completion page
    '/email-verification-required', // Email verification page
    '/terms', // Terms of use
    '/privacy', // Privacy policy
  ],
}
