/**
 * router/index.ts
 *
 * Automatic routes for `./src/pages/*.vue`
 */

import { setupLayouts } from 'virtual:generated-layouts'
// Composables
import { createRouter, createWebHistory } from 'vue-router'
import { routes } from 'vue-router/auto-routes'
import { authMiddleware, routeConfig } from '@/middleware/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: setupLayouts(routes),
  scrollBehavior (to, from, savedPosition) {
    // If the user used browser back/forward buttons, restore saved position
    if (savedPosition) {
      return savedPosition
    }
    // Otherwise, scroll to top
    return { top: 0 }
  },
})

// Workaround for https://github.com/vitejs/vite/issues/11804
router.onError((err, to) => {
  if (err?.message?.includes?.('Failed to fetch dynamically imported module')) {
    if (localStorage.getItem('vuetify:dynamic-reload')) {
      console.error('Dynamic import error, reloading page did not fix it', err)
    } else {
      localStorage.setItem('vuetify:dynamic-reload', 'true')
      location.assign(to.fullPath)
    }
  } else {
    console.error(err)
  }
})

// Global navigation guards for authentication
router.beforeEach(async to => {
  // Always initialize auth first
  await authMiddleware.initializeAuth()

  // Admin pages require the admin claim
  if (to.path === '/admin' || to.path.startsWith('/admin/')) {
    return authMiddleware.requireAdmin(to)
  }

  // Check if route requires authentication
  const requiresAuth = routeConfig.protected.includes(to.path)
    || routeConfig.protectedPrefixes.some(prefix => to.path.startsWith(prefix))

  if (requiresAuth) {
    return authMiddleware.requireAuth(to)
  }

  // Check if route should redirect authenticated users
  if (routeConfig.public.includes(to.path)) {
    return authMiddleware.redirectIfAuth(to)
  }

  // Open routes (routeConfig.open) and routes with no special auth requirements proceed
})

// Data loading is now handled centrally in App.vue on mount
// No need for router-based data loading

router.isReady().then(() => {
  localStorage.removeItem('vuetify:dynamic-reload')
})

export default router
