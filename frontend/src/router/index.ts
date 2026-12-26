import { createRouter, createWebHistory } from 'vue-router'
import AuthView from '@/features/auth/AuthView.vue'
import NotesView from '@/features/notes/NotesView.vue'
import InternshipSummaryView from '@/features/reports/InternshipSummaryView.vue'
import WeeklyReportView from '@/features/reports/WeeklyReportView.vue'
import SettingsView from '@/features/settings/SettingsView.vue'
import StandupsView from '@/features/standups/StandupsView.vue'
import TasksView from '@/features/tasks/TasksView.vue'
import DtrView from '@/features/timelogs/DtrView.vue'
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
        { path: '', name: 'home', component: HomeView },
        { path: 'dtr', name: 'dtr', component: DtrView },
        { path: 'tasks', name: 'tasks', component: TasksView },
        { path: 'standups', name: 'standups', component: StandupsView },
        { path: 'notes', name: 'notes', component: NotesView },
        { path: 'reports', name: 'reports', component: WeeklyReportView },
        { path: 'summary', name: 'summary', component: InternshipSummaryView },
        { path: 'settings', name: 'settings', component: SettingsView },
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
