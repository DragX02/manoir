import { defineStore } from 'pinia'
import { ref } from 'vue'

import { appelerApi, oublierJetonCsrf } from '@/lib/api'

export type Utilisateur = {
  id: number
  email: string
  pseudo: string
  est_admin: boolean
  email_verifie: boolean
  inscrit_le: string
}

// Qui est connecté : le serveur garde la session (cookie), ce store n'en garde qu'une copie.
export const useSessionStore = defineStore('session', () => {
  const utilisateur = ref<Utilisateur | null>(null)
  // Vrai une fois que le serveur a répondu à « qui suis-je ? » (évite de le redemander à chaque page).
  const chargee = ref(false)

  async function charger() {
    if (chargee.value) return
    try {
      utilisateur.value = await appelerApi<Utilisateur>('/auth/moi')
    } catch {
      // 401 (personne n'est connecté) ou serveur injoignable : on se comporte en visiteur.
      utilisateur.value = null
    }
    chargee.value = true
  }

  // Redemande au serveur qui est connecté (par exemple après la vérification de l'e-mail).
  async function rafraichir() {
    try {
      utilisateur.value = await appelerApi<Utilisateur>('/auth/moi')
    } catch {
      utilisateur.value = null
    }
  }

  async function renvoyerVerification() {
    await appelerApi('/auth/verification/envoyer', { methode: 'POST' })
  }

  // Valide l'adresse e-mail avec le jeton du lien reçu. Lance une erreur si le lien est invalide ou expiré.
  async function confirmerEmail(jeton: string) {
    await appelerApi('/auth/verification/confirmer', { methode: 'POST', corps: { jeton } })
    if (utilisateur.value) await rafraichir()
  }

  async function changerPseudo(pseudo: string) {
    utilisateur.value = await appelerApi<Utilisateur>('/auth/compte/pseudo', {
      methode: 'POST',
      corps: { pseudo },
    })
  }

  // La nouvelle adresse doit être confirmée : le serveur renvoie le compte avec `email_verifie` à faux.
  async function changerEmail(email: string, password: string) {
    utilisateur.value = await appelerApi<Utilisateur>('/auth/compte/email', {
      methode: 'POST',
      corps: { email, password },
    })
  }

  async function changerMotDePasse(passwordActuel: string, nouveauPassword: string) {
    await appelerApi('/auth/compte/mot-de-passe', {
      methode: 'POST',
      corps: { password_actuel: passwordActuel, nouveau_password: nouveauPassword },
    })
  }

  async function supprimerCompte(password: string) {
    await appelerApi('/auth/compte/suppression', { methode: 'POST', corps: { password } })
    utilisateur.value = null
    oublierJetonCsrf()
  }

  // Le serveur répond pareil que le compte existe ou non : on ne sait pas si un e-mail est parti.
  async function demanderReinitialisation(email: string) {
    await appelerApi('/auth/mot-de-passe-oublie', { methode: 'POST', corps: { email } })
  }

  // Lance une erreur (400) si le lien est faux, expiré ou déjà utilisé.
  async function reinitialiserMotDePasse(uid: string, jeton: string, nouveauPassword: string) {
    await appelerApi('/auth/mot-de-passe-reinitialiser', {
      methode: 'POST',
      corps: { uid, jeton, nouveau_password: nouveauPassword },
    })
  }

  async function sInscrire(email: string, pseudo: string, password: string) {
    utilisateur.value = await appelerApi<Utilisateur>('/auth/inscription', {
      methode: 'POST',
      corps: { email, pseudo, password },
    })
    chargee.value = true
    oublierJetonCsrf()
  }

  async function seConnecter(email: string, password: string) {
    utilisateur.value = await appelerApi<Utilisateur>('/auth/connexion', {
      methode: 'POST',
      corps: { email, password },
    })
    chargee.value = true
    oublierJetonCsrf()
  }

  async function seDeconnecter() {
    try {
      await appelerApi('/auth/deconnexion', { methode: 'POST' })
    } finally {
      // Même si le serveur est injoignable, l'écran ne doit plus se croire connecté.
      utilisateur.value = null
      oublierJetonCsrf()
    }
  }

  return {
    utilisateur,
    chargee,
    charger,
    rafraichir,
    renvoyerVerification,
    confirmerEmail,
    demanderReinitialisation,
    reinitialiserMotDePasse,
    changerPseudo,
    changerEmail,
    changerMotDePasse,
    supprimerCompte,
    sInscrire,
    seConnecter,
    seDeconnecter,
  }
})
