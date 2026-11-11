import { ref } from 'vue'

import { erreursDe } from './erreursFormulaire'

// État d'un formulaire qui envoie une requête : envoi en cours, erreurs par champ, message de réussite.
export function useEnvoi() {
  const enCours = ref(false)
  const erreurs = ref<Record<string, string[]>>({})
  const succes = ref('')

  // Renvoie vrai si l'action a réussi. Les erreurs de l'API sont rangées dans `erreurs`.
  async function envoyer(action: () => Promise<unknown>, messageSucces = '') {
    enCours.value = true
    erreurs.value = {}
    succes.value = ''
    try {
      await action()
      succes.value = messageSucces
      return true
    } catch (e) {
      erreurs.value = erreursDe(e)
      return false
    } finally {
      enCours.value = false
    }
  }

  return { enCours, erreurs, succes, envoyer }
}
