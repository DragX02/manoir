import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

type Objet = Record<string, unknown> & { id: string }
type Etat = { objets: Objet[]; matieres: Record<string, number>; cases: Record<string, number> }

const base = { niveau: 3, enchant: 0, description: '', aura: null }
const tenue: Objet = {
  ...base,
  id: 't1',
  type: 'armure',
  emplacement: 'torse',
  rarete: 'commun',
  nom: 'Tenue du mage',
  stats: { armure: 3 },
}
const inconnue: Objet = {
  ...base,
  id: 'x1',
  type: 'arme',
  rarete: 'epique',
  nom: 'Arme inconnue',
  identifie: false,
  niveau: 0,
  stats: {},
}
const revelee: Objet = {
  ...inconnue,
  nom: 'Lame des cendres',
  niveau: 3,
  identifie: true,
  stats: { degats: 30 },
}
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

async function ouvrir(page: Page) {
  const etat: Etat = {
    objets: [tenue, inconnue],
    matieres: { parchemin_identification: 1, encre_de_sang: 2 },
    cases: {},
  }
  const appels: [string, Record<string, unknown>][] = []
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  await page.route('**/api/**', async (route) => {
    const requete = route.request()
    const chemin = new URL(requete.url()).pathname
    const corps = (requete.postDataJSON() ?? {}) as Record<string, unknown>
    appels.push([chemin, corps])
    const repondre = (contenu: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(contenu) })
    if (chemin === '/api/auth/csrf') return repondre({ csrf_token: 'x' })
    if (chemin === '/api/auth/moi')
      return repondre({
        id: 1,
        email: 't@e.st',
        pseudo: 't',
        est_admin: false,
        email_verifie: true,
      })
    if (chemin === '/api/donjon/profil') return repondre(profil)
    if (chemin === '/api/donjon/inventaire') return repondre(etat)
    if (chemin === '/api/donjon/inventaire/deplacer') {
      const cle = corps.cle as string
      const occupant = Object.keys(etat.cases).find((k) => etat.cases[k] === corps.case)
      if (occupant) etat.cases[occupant] = etat.cases[cle]!
      etat.cases[cle] = corps.case as number
      return repondre({ inventaire: etat })
    }
    if (chemin === '/api/donjon/inventaire/identifier') {
      etat.objets = etat.objets.map((o) => (o.id === corps.cle ? revelee : o))
      delete etat.matieres.parchemin_identification
      return repondre({ objet: revelee, inventaire: etat })
    }
    return repondre({ detail: 'absent' }, 404)
  })
  await page.goto('/donjon')
  const sac = page.getByRole('region', { name: 'Sac' })
  await expect(sac.getByRole('button', { name: /^Case 1,/ })).toBeVisible()
  etat.cases = { t1: 0, x1: 1, 'm:parchemin_identification': 2, 'm:encre_de_sang': 3 }
  return { sac, appels, erreurs, etat }
}

test('chaque objet est une icône, l’inconnu montre son type et sa rareté', async ({ page }) => {
  const { sac, erreurs } = await ouvrir(page)
  await expect(sac.getByRole('button', { name: 'Case 1, Tenue du mage, porté' })).toBeVisible()
  await expect(sac.getByRole('button', { name: 'Case 2, Arme inconnue (épique)' })).toBeVisible()
  await expect(sac.locator('.sac-case svg')).toHaveCount(4)
  await expect(sac.locator('.sac-case svg[data-inconnu]')).toHaveCount(1)
  await sac.getByRole('button', { name: 'Case 2, Arme inconnue (épique)' }).click()
  await expect(sac.getByRole('button', { name: 'Équiper' })).toBeDisabled()
  expect(erreurs).toEqual([])
})

test('glisser à la souris range l’objet, et l’ordre tient au rechargement', async ({ page }) => {
  const { sac, appels } = await ouvrir(page)
  await sac
    .getByRole('button', { name: /^Case 4, Encre de sang/ })
    .dragTo(sac.getByRole('button', { name: 'Case 12, vide' }))
  await expect(sac.getByRole('button', { name: /^Case 12, Encre de sang/ })).toBeVisible()
  await expect
    .poll(() => appels)
    .toContainEqual(['/api/donjon/inventaire/deplacer', { cle: 'm:encre_de_sang', case: 11 }])
  await page.reload()
  await expect(
    page
      .getByRole('region', { name: 'Sac' })
      .getByRole('button', { name: /^Case 12, Encre de sang/ }),
  ).toBeVisible()
})

test('au clavier seul : prendre, viser, poser', async ({ page }) => {
  const { sac, appels } = await ouvrir(page)
  await sac.getByRole('button', { name: 'Case 1, Tenue du mage, porté' }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(sac.getByRole('button', { name: 'Case 10, Tenue du mage, porté' })).toBeVisible()
  await expect
    .poll(() => appels)
    .toContainEqual(['/api/donjon/inventaire/deplacer', { cle: 't1', case: 9 }])
})

test('glisser le parchemin d’identification sur l’objet inconnu le révèle', async ({ page }) => {
  const { sac, appels } = await ouvrir(page)
  await sac
    .getByRole('button', { name: /^Case 3, Parchemin d'identification/ })
    .dragTo(sac.getByRole('button', { name: 'Case 2, Arme inconnue (épique)' }))
  await expect(sac.getByRole('button', { name: 'Case 2, Lame des cendres' })).toBeVisible()
  await expect
    .poll(() => appels)
    .toContainEqual(['/api/donjon/inventaire/identifier', { cle: 'x1' }])
  await sac.getByRole('button', { name: 'Case 2, Lame des cendres' }).click()
  await expect(sac.getByRole('button', { name: 'Équiper' })).toBeEnabled()
  await expect(sac).toContainText('+30 dégâts face à rien')
})

test('le sac ne présente aucune violation axe', async ({ page }) => {
  const { sac } = await ouvrir(page)
  await sac.getByRole('button', { name: 'Case 2, Arme inconnue (épique)' }).click()
  const resultat = await new AxeBuilder({ page }).include('#titre-sac').include('.sac').analyze()
  expect(resultat.violations).toEqual([])
  await sac.screenshot({ path: 'test-results/sac.png' })
})

test('pendant le glisser, les cibles interdites sont grisées et l’objet glisse en douceur', async ({
  page,
}) => {
  const { sac } = await ouvrir(page)
  const parchemin = sac.getByRole('button', { name: /^Case 3, Parchemin d'identification/ })
  await sac.scrollIntoViewIfNeeded()
  const boite = (await parchemin.boundingBox())!
  await page.mouse.move(boite.x + boite.width / 2, boite.y + boite.height / 2)
  await page.mouse.down()
  await page.mouse.move(boite.x + 200, boite.y + 120, { steps: 6 })
  await expect(sac.locator('[data-cible="place:arme"]')).toHaveClass(/sac-interdit/)
  await expect(sac.getByRole('button', { name: 'Case 2, Arme inconnue (épique)' })).toHaveClass(
    /sac-identifier/,
  )
  await expect(sac.locator('.sac-fantome')).toBeVisible()
  await sac.screenshot({ path: 'test-results/sac-glisse.png' })
  await page.mouse.up()
  await expect(sac.locator('.sac-interdit')).toHaveCount(0)

  const encre = sac.getByRole('button', { name: /^Case 4, Encre de sang/ })
  const cible = sac.getByRole('button', { name: 'Case 20, vide' })
  await encre.dragTo(cible)
  const animee = await sac
    .getByRole('button', { name: /^Case 20, Encre de sang/ })
    .locator('svg')
    .evaluate((el) => el.getAnimations().length)
  expect(animee).toBeGreaterThan(0)
})

test('le survol d’un objet montre une infobulle', async ({ page }) => {
  const { sac } = await ouvrir(page)
  await sac.getByRole('button', { name: 'Case 1, Tenue du mage, porté' }).hover()
  const bulle = page.getByRole('tooltip')
  await expect(bulle).toContainText('Tenue du mage')
  await expect(bulle).toContainText('3 armure')
  await expect(bulle).toContainText('Porté')
  await page.mouse.move(0, 0)
  await expect(bulle).toBeHidden()
})
