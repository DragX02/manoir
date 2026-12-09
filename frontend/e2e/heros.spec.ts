import { expect, test, type Page } from '@playwright/test'

const CLASSES = ['guerrier', 'mage', 'rodeur', 'assassin', 'healer', 'demon']

async function ouvrir(page: Page, reglages: string) {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  await page.goto(`/test/heros?${reglages}`)
  await page.waitForFunction(() =>
    (window as unknown as { atelierHeros?: { pret: () => boolean } }).atelierHeros?.pret(),
  )
  await page.waitForTimeout(500)
  return erreurs
}

const captures = [
  ['jeu-couleur-crypte', 'vue=jeu&t=0'],
  ['jeu-couleur-glacier', 'vue=jeu&t=0&palette=Glacier%20des%20pendus'],
  ['jeu-silhouette', 'vue=jeu&rendu=silhouette&t=0'],
  ['jeu-gris', 'vue=jeu&rendu=gris&t=0'],
  ['face', 'vue=face&taille=agrandie&t=0'],
  ['dos', 'vue=dos&taille=agrandie&t=0'],
  ['marche', 'vue=face&taille=agrandie&anim=marche&t=0.18'],
  ['attaque', 'vue=face&taille=agrandie&anim=attaque&t=0.14'],
  ['touche', 'vue=face&taille=agrandie&anim=touche&t=0.06'],
  ['selectionne', 'vue=face&taille=agrandie&anim=selectionne&t=0.42'],
  ['variation', 'vue=face&taille=agrandie&t=0&graine=11'],
  ['corps-au-hasard', 'vue=face&taille=agrandie&t=0&graine=101'],
  ['silhouette-corps-au-hasard', 'vue=jeu&rendu=silhouette&t=0&graine=57'],
  ['avant-jeu', 'modele=avant&vue=jeu&t=0'],
  ['avant-face', 'modele=avant&vue=face&taille=agrandie&t=0'],
] as const

for (const [nom, reglages] of captures) {
  test(`capture ${nom}`, async ({ page }) => {
    const erreurs = await ouvrir(page, reglages)
    await expect(page.getByTestId('atelier-toile')).toHaveScreenshot(`${nom}.png`)
    expect(erreurs).toEqual([])
  })
}

for (const modele of ['avant', 'apres']) {
  test(`chaque héros ${modele} coûte au plus 3 draw calls`, async ({ page }) => {
    await ouvrir(page, `modele=${modele}&vue=face&t=0`)
    for (const classe of CLASSES) {
      const cellules = page.getByTestId(`mesure-${classe}`).locator('td')
      const appels = Number(await cellules.nth(1).textContent())
      expect(appels).toBeGreaterThan(0)
      expect(appels).toBeLessThanOrEqual(3)
    }
  })
}

test('les 5 animations tournent avec le nouveau modèle', async ({ page }) => {
  for (const anim of ['repos', 'marche', 'attaque', 'touche', 'selectionne']) {
    const erreurs = await ouvrir(page, `vue=face&anim=${anim}`)
    expect(erreurs).toEqual([])
  }
})
