import { expect, test, type Page, type Route } from '@playwright/test'

const cellules = [0, 1, 2, 3].map((y) =>
  [0, 1, 2, 3].map((x) => ({ x, y, murs: { n: y === 0, s: y === 3, o: x === 0, e: x === 3 } })),
)
const profil = {
  id: 7,
  pseudo: 'Ombre',
  intro_vue: true,
  classe: 'guerrier',
  niveau: 3,
  experience: 10,
  dans_niveau: 10,
  pour_niveau: 100,
  stats: {},
  competences: {},
  equipement: {},
  potions_auto: {},
  apparence: {},
}
const indices: Record<string, { sous_boss: string; texte: string; item_cle: string }> = {
  sb1: { sous_boss: 'Goule', texte: 'Le premier mot est sang.', item_cle: 'Calice' },
  sb2: { sous_boss: 'Spectre', texte: 'Le second est lune.', item_cle: 'Miroir' },
  sb3: { sous_boss: 'Corbeau', texte: 'Assemble-les.', item_cle: 'Clef' },
}

function partie(id: string, etage: number) {
  return {
    partie_id: id,
    etage,
    theme: 'Crypte des cendres',
    carte: {
      largeur: 4,
      hauteur: 4,
      cellules,
      salles: [
        { id: 'depart', x: 0, y: 0, role: 'depart' },
        { id: 'sb1', x: 3, y: 0, role: 'sous_boss', nom: 'Goule' },
        { id: 'sb2', x: 0, y: 3, role: 'sous_boss', nom: 'Spectre' },
        { id: 'sb3', x: 3, y: 2, role: 'sous_boss', nom: 'Corbeau' },
        { id: 'boss', x: 3, y: 3, role: 'boss' },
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
      titre: `La nuit rouge, étage ${etage}`,
      intro: 'Le manoir s’éveille.',
      boss: 'Comte Vrael',
      enigme: 'Quelle lune se lève ce soir ?',
      items_cles: ['Calice', 'Miroir', 'Clef'],
    },
    inventaire: { objets: [], matieres: {} },
  }
}

async function preparer(page: Page, admin: boolean) {
  const appels: { methode: string; chemin: string; corps: unknown }[] = []
  const repondre = (route: Route, corps: unknown, statut = 200) =>
    route.fulfill({ status: statut, contentType: 'application/json', body: JSON.stringify(corps) })
  await page.route('**/api/**', async (route) => {
    const requete = route.request()
    const chemin = new URL(requete.url()).pathname
    const corps = requete.postData() ? requete.postDataJSON() : null
    appels.push({ methode: requete.method(), chemin, corps })
    const cle = `${requete.method()} ${chemin}`
    if (cle === 'GET /api/auth/csrf') return repondre(route, { csrf_token: 'x' })
    if (cle === 'GET /api/auth/moi')
      return repondre(route, {
        id: 1,
        email: 'admin@example.com',
        pseudo: 'admin',
        est_admin: admin,
        email_verifie: true,
      })
    if (cle === 'GET /api/donjon/profil' || cle === 'PUT /api/donjon/profil')
      return repondre(route, profil)
    if (cle === 'GET /api/donjon/inventaire') return repondre(route, { objets: [], matieres: {} })
    if (cle === 'POST /api/donjon/parties')
      return repondre(
        route,
        corps?.suite_de === 'etage1' ? partie('etage2', 2) : partie('etage1', 1),
      )
    if (cle === 'POST /api/donjon/parties/etage1/indices')
      return repondre(route, indices[corps.salle_id])
    if (cle === 'POST /api/donjon/parties/etage1/sortie')
      return repondre(
        route,
        corps.reponse?.toLowerCase() === 'lune de sang'
          ? { sortie: true, etage: 1, etage_suivant: 2 }
          : { sortie: false },
      )
    return repondre(route, { detail: 'absent' }, 404)
  })
  await page.goto('/donjon')
  await page.getByRole('button', { name: 'Entrer', exact: true }).click()
  await expect(page).toHaveURL(/\/donjon\/partie\/etage1$/)
  await expect(page.getByTestId('etage')).toHaveText('Étage 1')
  return appels
}

async function outils(page: Page) {
  await page.getByRole('button', { name: 'Commandes' }).click()
  return page.getByRole('group', { name: 'Outils d’administration' })
}

test('boss vaincu et énigme des 3 sous-boss réussie : téléporté à l’étage 2', async ({ page }) => {
  const appels = await preparer(page, true)
  const admin = await outils(page)
  await admin.getByRole('button', { name: 'Invincible : non' }).click()
  await expect(admin.getByRole('button', { name: 'Invincible : oui' })).toBeVisible()
  await admin.getByRole('button', { name: 'Vaincre gardiens et boss' }).click()
  for (const item of ['Calice', 'Miroir', 'Clef'])
    await expect(page.locator('.donjon-quetes li', { hasText: item })).toHaveClass(/border-amber/)
  const demandes = appels.filter((a) => a.chemin.endsWith('/indices')).map((a) => a.corps)
  expect(demandes).toEqual([{ salle_id: 'sb1' }, { salle_id: 'sb2' }, { salle_id: 'sb3' }])

  await admin.getByRole('button', { name: 'Aller à l’autel' }).click()
  const autel = page.getByRole('dialog')
  await expect(autel).toContainText('Quelle lune se lève ce soir ?')
  await autel.getByLabel('Ta réponse').fill('soleil')
  await autel.getByRole('button', { name: 'Répondre' }).click()
  await expect(autel).toContainText('Ce n’est pas le bon mot')
  await expect(page).toHaveURL(/etage1$/)

  await autel.getByLabel('Ta réponse').fill('Lune de sang')
  await autel.getByRole('button', { name: 'Répondre' }).click()
  await expect(page).toHaveURL(/\/donjon\/partie\/etage2$/)
  await expect(page.getByTestId('etage')).toHaveText('Étage 2')
  await expect(page.getByRole('heading', { name: 'La nuit rouge, étage 2' })).toBeVisible()
  const suite = appels.filter((a) => a.methode === 'POST' && a.chemin === '/api/donjon/parties')
  expect(suite.at(-1)?.corps).toMatchObject({ suite_de: 'etage1' })
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('déposer les 3 items clés à l’autel n’est possible qu’après les 3 sous-boss', async ({
  page,
}) => {
  await preparer(page, true)
  const admin = await outils(page)
  await admin.getByRole('button', { name: 'Vaincre gardiens et boss' }).click()
  await admin.getByRole('button', { name: 'Aller à l’autel' }).click()
  await expect(page.getByRole('button', { name: 'Déposer les items clés' })).toBeEnabled()
})

test('un joueur non admin n’a pas les outils d’administration', async ({ page }) => {
  await preparer(page, false)
  await page.getByRole('button', { name: 'Commandes' }).click()
  await expect(page.getByRole('group', { name: 'Outils d’administration' })).toHaveCount(0)
})
