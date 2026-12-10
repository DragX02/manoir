import { createRouter, createWebHistory, type Router, type RouteRecordRaw } from 'vue-router'

import { PAGE_DU_JOUEUR } from '@/lib/redirection'
import { useSessionStore } from '@/stores/session'
import LandingView from '@/views/LandingView.vue'

// La page tarifs est provisoire : sa vue affiche le titre donné dans `meta`.
// `meta.invite` : page réservée aux visiteurs, un joueur déjà connecté est renvoyé à son tableau de bord.
// `meta.requiertConnexion` : page réservée aux joueurs connectés, un visiteur est renvoyé à la connexion.
// Les routes sont exportées pour pouvoir être testées avec un historique en mémoire.
export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'accueil', component: LandingView, meta: { invite: true } },
  {
    path: '/connexion',
    name: 'connexion',
    component: () => import('@/views/ConnexionView.vue'),
    meta: { titre: 'Connexion', invite: true },
  },
  {
    path: '/inscription',
    name: 'inscription',
    component: () => import('@/views/InscriptionView.vue'),
    meta: { titre: 'Inscription', invite: true },
  },
  {
    path: '/mot-de-passe-oublie',
    name: 'mot-de-passe-oublie',
    component: () => import('@/views/MotDePasseOublieView.vue'),
    meta: { titre: 'Mot de passe oublié', invite: true },
  },
  {
    path: '/reinitialisation-mot-de-passe',
    name: 'reinitialisation-mot-de-passe',
    component: () => import('@/views/ReinitialisationMotDePasseView.vue'),
    meta: { titre: 'Nouveau mot de passe' },
  },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: () => import('@/views/DashboardView.vue'),
    meta: { titre: 'Tableau de bord', requiertConnexion: true },
  },
  {
    path: '/compte',
    name: 'compte',
    component: () => import('@/views/CompteView.vue'),
    meta: { titre: 'Mon compte', requiertConnexion: true },
  },
  {
    path: '/tableau-admin',
    name: 'tableau-admin',
    component: () => import('@/views/AdminView.vue'),
    meta: { titre: 'Administration', requiertConnexion: true, requiertAdmin: true },
  },
  {
    path: '/verification-email',
    name: 'verification-email',
    component: () => import('@/views/VerificationEmailView.vue'),
    meta: { titre: 'Vérification de l’e-mail' },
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
    component: () => import('@/views/MentionsLegalesView.vue'),
    meta: { titre: 'Mentions légales' },
  },
  {
    path: '/test/themes',
    name: 'test-themes',
    component: () => import('@/views/TestThemesView.vue'),
    meta: { titre: 'Test des thèmes' },
  },
  {
    path: '/test/heros',
    name: 'test-heros',
    component: () => import('@/views/TestHerosView.vue'),
    meta: { titre: 'Atelier des héros' },
  },
  {
    path: '/intro',
    name: 'intro',
    component: () => import('@/views/IntroView.vue'),
    meta: { titre: 'Intro', requiertConnexion: true },
  },
  {
    path: '/donjon/creation',
    name: 'creation-personnage',
    component: () => import('@/views/CreationPersonnageView.vue'),
    meta: { titre: 'Création de personnage', requiertConnexion: true },
  },
  {
    path: '/donjon/personnages',
    name: 'personnages',
    component: () => import('@/views/PersonnagesView.vue'),
    meta: { titre: 'Mes personnages', requiertConnexion: true },
  },
  {
    path: '/donjon',
    name: 'donjon',
    component: () => import('@/views/DonjonView.vue'),
    meta: { titre: 'Le donjon', requiertConnexion: true },
  },
  {
    path: '/donjon/partie/:id',
    name: 'donjon-partie',
    component: () => import('@/views/DonjonPartieView.vue'),
    meta: { titre: 'Donjon', requiertConnexion: true },
  },
  {
    path: '/partie/nouvelle',
    name: 'nouvelle-partie',
    component: () => import('@/views/NouvellePartieView.vue'),
    meta: { titre: 'Nouvelle partie', requiertConnexion: true },
  },
  {
    path: '/partie/:id',
    name: 'partie',
    component: () => import('@/views/PartieView.vue'),
    meta: { titre: 'Partie', requiertConnexion: true },
  },
]

// Avant chaque page, on sait qui est connecté (le serveur n'est interrogé qu'une fois, ensuite le store s'en souvient).
export function ajouterGardes(routeur: Router) {
  routeur.beforeEach(async (to) => {
    const session = useSessionStore()
    await session.charger()
    if (to.meta.invite && session.utilisateur) return PAGE_DU_JOUEUR
    if (to.meta.requiertConnexion && !session.utilisateur) {
      return { name: 'connexion', query: { redirection: to.fullPath } }
    }
    if (to.meta.requiertAdmin && !session.utilisateur?.est_admin) return PAGE_DU_JOUEUR
  })
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: (to) => (to.hash ? { el: to.hash } : { top: 0 }),
})
ajouterGardes(router)

export default router
