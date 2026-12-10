import { expect, test, type Page } from '@playwright/test'

const cellules = [0, 1, 2].map((y) =>
  [0, 1, 2].map((x) => ({ x, y, murs: { n: y === 0, s: y === 2, o: x === 0, e: x === 2 } })),
)
const objets = [
  {
    id: 't1',
    type: 'armure',
    emplacement: 'torse',
    modele: 'depart_mage',
    niveau: 1,
    rarete: 'commun',
    enchant: 0,
    nom: 'Tenue du mage',
    description: '',
    aura: null,
    stats: { armure: 3 },
  },
  {
    id: 'h1',
    type: 'armure',
    emplacement: 'tete',
    niveau: 4,
    rarete: 'epique',
    enchant: 0,
    nom: 'Heaume noir',
    description: '',
    aura: null,
    stats: { armure: 4 },
  },
]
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
  equipement: { torse: 't1' },
  potions_auto: {},
  apparence: {},
}
const partie = {
  partie_id: 'p123',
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
    titre: 'La Crypte des Cendres',
    intro: 'Bienvenue.',
    boss: 'Le Monarque Calciné',
    enigme: '?',
    items_cles: ['Fanal éteint', 'Encensoir de suie', 'Urne de givre'],
  },
  inventaire: { objets, matieres: {} },
}

async function entrer(page: Page) {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  const reponses: Record<string, unknown> = {
    'GET /api/auth/csrf': { csrf_token: 'x' },
    'GET /api/auth/moi': {
      id: 1,
      email: 'test@example.com',
      pseudo: 'testeur',
      est_admin: false,
      email_verifie: true,
    },
    'GET /api/donjon/profil': profil,
    'PUT /api/donjon/profil': profil,
    'GET /api/donjon/inventaire': { objets, matieres: {} },
    'POST /api/donjon/parties': partie,
  }
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url())
    const corps = reponses[`${route.request().method()} ${url.pathname}`]
    return route.fulfill({
      status: corps ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(corps ?? { detail: 'absent' }),
    })
  })
  await page.goto('/donjon')
  await page.getByRole('button', { name: 'Entrer', exact: true }).click()
  await expect(page).toHaveURL(/\/donjon\/partie\/p123$/)
  await expect(page.getByRole('heading', { name: 'La Crypte des Cendres' })).toBeVisible()
  return erreurs
}

test('le jeu occupe tout le navigateur, quêtes sous la mini-carte et sac en bas à gauche', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  const erreurs = await entrer(page)
  const scene = await page.locator('.donjon-scene').boundingBox()
  expect(scene).toMatchObject({ x: 0, y: 0, width: 1366, height: 768 })
  const carte = (await page.locator('.donjon-minicarte').boundingBox())!
  const quetes = (await page.locator('.donjon-quetes').boundingBox())!
  expect(quetes.y).toBeGreaterThan(carte.y + carte.height)
  expect(quetes.x + quetes.width).toBeCloseTo(carte.x + carte.width, -1)
  const sac = (await page.getByRole('button', { name: 'Inventaire (B)' }).boundingBox())!
  expect(sac.x).toBeLessThan(40)
  expect(sac.y + sac.height).toBeGreaterThan(768 - 40)
  expect(erreurs).toEqual([])
})

test('B ouvre et ferme l’inventaire, l’icône aussi', async ({ page }) => {
  await entrer(page)
  const inventaire = page.getByRole('dialog', { name: 'Inventaire' })
  await page.keyboard.press('b')
  await expect(inventaire).toBeVisible()
  await expect(inventaire.getByRole('button', { name: 'Case 2, Heaume noir' })).toBeVisible()
  await page.keyboard.press('b')
  await expect(inventaire).toBeHidden()
  await page.getByRole('button', { name: 'Inventaire (B)' }).click()
  await expect(inventaire).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(inventaire).toBeHidden()
})

test('le focus entre dans l’inventaire, y reste et revient sur le sac', async ({ page }) => {
  await entrer(page)
  const inventaire = page.getByRole('dialog', { name: 'Inventaire' })
  await page.keyboard.press('b')
  await expect(
    inventaire.getByRole('button', { name: 'Case 1, Tenue du mage, porté' }),
  ).toBeFocused()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    expect(await inventaire.evaluate((d) => d.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Shift+Tab')
  expect(await inventaire.evaluate((d) => d.contains(document.activeElement))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Inventaire (B)' })).toBeFocused()
})

test('équiper depuis l’inventaire en partie sauve le profil', async ({ page }) => {
  await entrer(page)
  const sauvegarde = page.waitForRequest(
    (r) => r.method() === 'PUT' && r.url().endsWith('/api/donjon/profil'),
  )
  await page.keyboard.press('b')
  const inventaire = page.getByRole('dialog', { name: 'Inventaire' })
  await inventaire
    .getByRole('button', { name: 'Case 2, Heaume noir' })
    .dragTo(inventaire.locator('[data-cible="place:tete"]'))
  const corps = (await sauvegarde).postDataJSON() as { equipement: Record<string, string> }
  expect(corps.equipement).toMatchObject({ torse: 't1', tete: 'h1' })
})
