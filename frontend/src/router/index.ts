import { createRouter, createWebHistory } from 'vue-router'

import LandingView from '@/views/LandingView.vue'

// Les pages connexion, inscription et mentions légales sont provisoires :
// elles partagent la même vue, qui affiche le titre donné dans `meta`.
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'accueil', component: LandingView },
    {
      path: '/connexion',
      name: 'connexion',
      component: () => import('@/views/BientotDisponibleView.vue'),
      meta: { titre: 'Connexion' },
    },
    {
      path: '/inscription',
      name: 'inscription',
      component: () => import('@/views/BientotDisponibleView.vue'),
      meta: { titre: 'Inscription' },
    },
    {
      path: '/mentions-legales',
      name: 'mentions-legales',
      component: () => import('@/views/BientotDisponibleView.vue'),
      meta: { titre: 'Mentions légales' },
    },
  ],
  // Revient en haut de page à chaque changement de route.
  scrollBehavior: () => ({ top: 0 }),
})

export default router
