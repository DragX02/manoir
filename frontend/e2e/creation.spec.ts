import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const ombre = {
  id: 1,
  pseudo: 'Ombre',
  classe: 'assassin',
  niveau: 4,
  intro_vue: true,
  apparence: {},
}

async function simuler(page: Page) {
  await page.addInitScript(() => {
    Math.random = () => 0.42
  })
  const reponses: Record<string, unknown> = {
    'GET /api/auth/csrf': { csrf_token: 'jeton' },
    'GET /api/auth/moi': {
      id: 1,
      email: 'test@example.com',
      pseudo: 'testeur',
      est_admin: false,
      email_verifie: true,
    },
    'GET /api/donjon/personnages': {
      personnages: [ombre],
      max: 4,
      actif: null,
      plafond: 6,
      etages_reussis: 17,
      etages_par_place: 10,
    },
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
}

async function ouvrir(page: Page) {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  await simuler(page)
  await page.goto('/donjon/creation')
  await expect(page.getByRole('heading', { name: 'Nouveau personnage' })).toBeVisible()
  await page.waitForTimeout(1500)
  return erreurs
}

const classeChoisie = (page: Page) =>
  page
    .getByRole('complementary', { name: 'Classes et places' })
    .locator('button[aria-pressed="true"]')

for (const taille of [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
]) {
  test(`plein écran en ${taille.width} × ${taille.height}`, async ({ page }) => {
    await page.setViewportSize(taille)
    const erreurs = await ouvrir(page)
    const boite = await page.locator('main').first().boundingBox()
    expect(boite?.width).toBe(taille.width)
    expect(boite?.height).toBe(taille.height)
    await expect(page).toHaveScreenshot(`creation-${taille.width}.png`)
    expect(erreurs).toEqual([])
  })
}

test('les flèches et le clavier changent de classe', async ({ page }) => {
  await ouvrir(page)
  await expect(classeChoisie(page)).toContainText('Guerrier')
  await page.getByRole('button', { name: 'Classe suivante' }).click()
  await expect(classeChoisie(page)).toContainText('Mage')
  await page.getByRole('button', { name: 'Classe précédente' }).click()
  await expect(classeChoisie(page)).toContainText('Guerrier')
  await page.keyboard.press('ArrowLeft')
  await expect(classeChoisie(page)).toContainText('Démon')
  await page.keyboard.press('ArrowRight')
  await expect(classeChoisie(page)).toContainText('Guerrier')
})

test('glisser l’aperçu ne bloque pas les flèches', async ({ page }) => {
  await ouvrir(page)
  const apercu = page.getByRole('region', { name: 'Aperçu du héros' })
  const boite = (await apercu.boundingBox())!
  await page.mouse.move(boite.x + boite.width / 2, boite.y + boite.height / 2)
  await page.mouse.down()
  await page.mouse.move(boite.x + boite.width / 2 + 120, boite.y + boite.height / 2, { steps: 5 })
  await page.mouse.up()
  await page.getByRole('button', { name: 'Classe suivante' }).click()
  await expect(classeChoisie(page)).toContainText('Mage')
})

test('l’onglet visage et le zoom', async ({ page }) => {
  await ouvrir(page)
  await page.getByRole('tab', { name: 'Visage' }).click()
  await page.getByRole('button', { name: 'Zoomer', exact: true }).click()
  await page.waitForTimeout(1500)
  await expect(page.getByRole('region', { name: 'Aperçu du héros' })).toHaveScreenshot(
    'creation-visage-zoom.png',
  )
})

test('les places verrouillées expliquent les étages', async ({ page }) => {
  await ouvrir(page)
  const places = page.getByTestId('places')
  await expect(places.getByText('Place verrouillée')).toHaveCount(2)
  await expect(places).toContainText('7 / 10')
  await page.getByRole('button', { name: '+ Débloquer une place' }).click()
  await expect(page.getByRole('note')).toContainText('Encore 3 étage(s)')
})

test('Échap revient à la liste', async ({ page }) => {
  await ouvrir(page)
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/donjon\/personnages$/)
})

test('aucune violation d’accessibilité', async ({ page }) => {
  await ouvrir(page)
  const resultat = await new AxeBuilder({ page }).include('main').analyze()
  expect(
    resultat.violations.map(
      (v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([])
})
