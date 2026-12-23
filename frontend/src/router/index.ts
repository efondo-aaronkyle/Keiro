import { createRouter, createWebHistory } from 'vue-router'
import ModulePlaceholder from '@/components/shared/ModulePlaceholder.vue'
import AuthView from '@/features/auth/AuthView.vue'
import AppShell from '@/layouts/AppShell.vue'
import { useAuthStore } from '@/stores/auth'
import HomeView from '@/views/HomeView.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: AuthView,
      meta: { guestOnly: true },
    },
    {
      path: '/',
      component: AppShell,
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          name: 'home',
          component: HomeView,
        },
        {
          path: 'dtr',
          name: 'dtr',
          component: ModulePlaceholder,
          props: {
            title: 'OJT Time & DTR Tracker',
            subtitle: 'Offline clock-in/out, integer-minute precision, and PDF DTR exports.',
          },
        },
        {
          path: 'standups',
          name: 'standups',
          component: ModulePlaceholder,
          props: {
            title: 'Daily Standups',
            subtitle: 'Yesterday / Today / Blockers logs with Markdown export.',
          },
        },
        {
          path: 'notes',
          name: 'notes',
          component: ModulePlaceholder,
          props: {
            title: 'Bug & TIL Journal',
            subtitle: 'Offline Markdown engineering fieldbook with Shiki code highlighting.',
          },
        },
        {
          path: 'settings',
          name: 'settings',
          component: ModulePlaceholder,
          props: {
            title: 'Internship Settings',
            subtitle: 'Required OJT hours, company/supervisor details, and timezone.',
          },
        },
      ],
    },
  ],
})

router.beforeEach((to) => {
  const authStore = useAuthStore()

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return { name: 'login' }
  }

  if (to.meta.guestOnly && authStore.isAuthenticated) {
    return { name: 'home' }
  }

  return true
})
