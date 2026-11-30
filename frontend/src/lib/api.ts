export class ErreurApi extends Error {
  constructor(
    public statut: number,
    message: string,
    public categorie?: string,
    // Erreurs de validation (422), par champ : { email: ['…'], general: ['…'] }.
    public erreurs?: Record<string, string[]>,
  ) {
    super(message)
  }
}

type Options = {
  methode?: 'GET' | 'POST' | 'PUT'
  corps?: unknown
}

let jetonCsrf = ''

// Django change le jeton CSRF à chaque connexion et déconnexion : l'ancien n'est plus valable.
export function oublierJetonCsrf() {
  jetonCsrf = ''
}

async function lireJetonCsrf() {
  if (!jetonCsrf) {
    const reponse = await fetch('/api/auth/csrf', { credentials: 'include' })
    jetonCsrf = (await reponse.json()).csrf_token
  }
  return jetonCsrf
}

async function envoyer(chemin: string, options: Options) {
  const methode = options.methode ?? 'GET'
  const entetes: Record<string, string> = { Accept: 'application/json' }
  if (methode !== 'GET') {
    entetes['Content-Type'] = 'application/json'
    entetes['X-CSRFToken'] = await lireJetonCsrf()
  }
  return fetch(`/api${chemin}`, {
    method: methode,
    headers: entetes,
    credentials: 'include',
    body: options.corps === undefined ? undefined : JSON.stringify(options.corps),
  })
}

export async function appelerApi<T>(chemin: string, options: Options = {}): Promise<T> {
  let reponse = await envoyer(chemin, options)
  if (reponse.status === 403 && (options.methode === 'POST' || options.methode === 'PUT')) {
    jetonCsrf = ''
    reponse = await envoyer(chemin, options)
  }
  const donnees = await reponse.json().catch(() => ({}))
  if (!reponse.ok) {
    throw new ErreurApi(
      reponse.status,
      donnees.detail ?? 'Erreur inattendue.',
      donnees.categorie,
      donnees.erreurs,
    )
  }
  return donnees as T
}
