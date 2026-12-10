import { expect, test, type Page } from '@playwright/test'

const cellules = [0, 1, 2].map((y) =>
  [0, 1, 2].map((x) => ({ x, y, murs: { n: y === 0, s: y === 2, o: x === 0, e: x === 2 } })),
)
const inventaire = { objets: [], matieres: {}, cases: {} }
const profil = {
  id: 7,
  pseudo: 'Ombre',
  intro_vue: true,
  classe: 'mage',
  niveau: 4,
  experience: 10,
  dans_niveau: 10,
  pour_niveau: 100,
  stats: {},
  competences: {},
  equipement: {},
  potions_auto: {},
  apparence: {},
  origine: 'heritier',
}
const histoire = {
  saison: 1,
  chapitre: 10,
  chapitres: 10,
  etape: 'Le Cœur du manoir',
  mystere: 'Qui a maudit les Valcourt ?',
  chroniques: [],
  penchant: { misericorde: 1, ambition: 0 },
  fin: null,
}
const partie = {
  partie_id: 'p123',
  etage: 10,
  theme: 'Crypte',
  carte: {
    largeur: 3,
    hauteur: 3,
    cellules,
    salles: [
      { id: 'depart', x: 0, y: 0, role: 'depart' },
      { id: 'sb', x: 2, y: 0, role: 'sous_boss', nom: 'Gardien' },
      { id: 'boss', x: 2, y: 2, role: 'boss' },
    ],
    palette: {
      principale: '#b8552e',
      secondaire: '#6e6459',
      accent: '#e8a13c',
      sol: '#1a1512',
      murs: '#2b231d',
    },
    theme: 'Crypte',
  },
  quete: {
    titre: 'Le Cœur du manoir',
    intro: 'Bienvenue.',
    boss: 'Le Gardien du Portail',
    enigme: 'Qui a maudit les Valcourt ?',
    items_cles: ['Fanal éteint'],
  },
  histoire,
  inventaire,
}

async function entrer(page: Page, choixRefuses = 0) {
  const appels: string[] = []
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  const reponses: Record<string, unknown> = {
    'GET /api/auth/csrf': { csrf_token: 'x' },
    'GET /api/auth/moi': {
      id: 1,
      email: 'admin@example.com',
      pseudo: 'admin',
      est_admin: true,
      email_verifie: true,
    },
    'GET /api/donjon/profil': profil,
    'PUT /api/donjon/profil': profil,
    'GET /api/donjon/inventaire': inventaire,
    'GET /api/donjon/campagne': { campagne: { ...histoire, chapitre: 1 } },
    'POST /api/donjon/parties': partie,
    'POST /api/donjon/parties/p123/butin': { butin: [], inventaire },
    'POST /api/donjon/parties/p123/indices': {
      sous_boss: 'Le Fossoyeur',
      texte: 'Le nom commence par A.',
      item_cle: 'Fanal éteint',
      dilemme: 'Le Fossoyeur lâche sa pelle et supplie.',
      options: { a: 'L’épargner', b: 'Prendre son pouvoir' },
    },
    'POST /api/donjon/parties/p123/choix': {
      option: 'a',
      suite: 'Il s’enfuit en murmurant ton nom.',
      recompense: { matiere: 'parchemin_identification', quantite: 1 },
      penchant: { misericorde: 2, ambition: 0 },
      inventaire,
    },
    'POST /api/donjon/parties/p123/sortie': {
      sortie: true,
      etage: 10,
      etage_suivant: 11,
      chronique: 'Étage 10, Le Cœur du manoir : Le Fossoyeur (épargné).',
      epilogue: { fin: 'redemption', texte: 'Tu passes, Ombre, et le manoir respire.' },
      coupable: 'Aldric Valcourt',
    },
  }
  await page.route('**/api/**', (route) => {
    const cle = `${route.request().method()} ${new URL(route.request().url()).pathname}`
    appels.push(cle)
    if (cle === 'POST /api/donjon/parties/p123/choix' && choixRefuses > 0) {
      choixRefuses -= 1
      return route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Les agents hésitent, réessaie.', categorie: 'refus' }),
      })
    }
    const corps = reponses[cle]
    return route.fulfill({
      status: corps ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(corps ?? { detail: 'absent' }),
    })
  })
  await page.goto('/donjon')
  await expect(page.getByRole('region', { name: 'Chronique' })).toContainText(
    'Qui a maudit les Valcourt ?',
  )
  await page.getByRole('button', { name: 'Entrer', exact: true }).click()
  await expect(page).toHaveURL(/\/donjon\/partie\/p123$/)
  return { appels, erreurs }
}

test('le chapitre, le choix après le gardien puis l’épilogue de la finale', async ({ page }) => {
  const { appels, erreurs } = await entrer(page)
  await expect(page.getByTestId('etage')).toContainText('Chapitre 10/10')
  await expect(page.getByTestId('chapitre')).toContainText('Le Cœur du manoir')

  await page.getByRole('button', { name: 'Commandes' }).click()
  await page.getByRole('button', { name: 'Vaincre gardiens et boss' }).click()
  const dialogue = page.getByRole('dialog')
  await expect(dialogue.getByRole('heading')).toHaveText('Le Fossoyeur est à ta merci')
  await expect(dialogue.getByRole('button', { name: 'L’épargner' })).toBeFocused()
  await dialogue.getByRole('button', { name: 'L’épargner' }).click()
  await expect(dialogue.getByRole('status')).toHaveText('Il s’enfuit en murmurant ton nom.')
  await dialogue.getByRole('button', { name: 'Continuer' }).click()
  await expect(dialogue).toBeHidden()
  await expect(page.locator('.donjon-journal')).toContainText('L’épargner : Il s’enfuit')
  expect(appels).toContain('POST /api/donjon/parties/p123/choix')

  await page.getByRole('button', { name: 'Aller à l’autel' }).click()
  await page.getByRole('textbox', { name: 'Ta réponse' }).fill('aldric valcourt')
  await page.getByRole('button', { name: 'Répondre' }).click()
  await expect(page.getByTestId('coupable')).toHaveText('Le coupable : Aldric Valcourt')
  await expect(page.getByTestId('epilogue')).toHaveText('Tu passes, Ombre, et le manoir respire.')
  await expect(page.getByRole('button', { name: 'Descendre plus profond' })).toBeVisible()
  expect(appels.filter((a) => a === 'POST /api/donjon/parties')).toHaveLength(1)
  expect(erreurs).toEqual([])
})

test('un choix refusé peut être réessayé, sans se faire passer pour la suite', async ({ page }) => {
  await entrer(page, 1)
  await page.getByRole('button', { name: 'Commandes' }).click()
  await page.getByRole('button', { name: 'Vaincre gardiens et boss' }).click()
  const dialogue = page.getByRole('dialog')
  await dialogue.getByRole('button', { name: 'L’épargner' }).click()
  await expect(dialogue.getByRole('alert')).toContainText('Les agents hésitent, réessaie.')
  await expect(dialogue.getByRole('status')).toHaveCount(0)
  await expect(dialogue.getByRole('button', { name: 'L’épargner' })).toBeFocused()
  await dialogue.getByRole('button', { name: 'L’épargner' }).click()
  await expect(dialogue.getByRole('status')).toHaveText('Il s’enfuit en murmurant ton nom.')
})
