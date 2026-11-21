import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

import LandingView from '@/views/LandingView.vue'

export const routes: RouteRecordRaw[] = [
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
    path: '/tarifs',
    name: 'tarifs',
    component: () => import('@/views/BientotDisponibleView.vue'),
    meta: { titre: 'Tarifs' },
  },
  {
    path: '/mentions-legales',
    name: 'mentions-legales',
    component: () => import('@/views/BientotDisponibleView.vue'),
    meta: { titre: 'Mentions légales' },
  },
  {
    path: '/test/themes',
    name: 'test-themes',
    component: () => import('@/views/TestThemesView.vue'),
    meta: { titre: 'Test des thèmes' },
  },
  {
    path: '/partie/nouvelle',
    name: 'nouvelle-partie',
    component: () => import('@/views/NouvellePartieView.vue'),
    meta: { titre: 'Nouvelle partie' },
  },
  {
    path: '/partie/:id',
    name: 'partie',
    component: () => import('@/views/PartieView.vue'),
    meta: { titre: 'Partie' },
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

export default router
