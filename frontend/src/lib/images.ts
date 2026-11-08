// Charge les images avec import.meta.glob : Vite les repère au build
// et leur donne l'URL finale (avec hash), sans chemin /src/... en dur.

// Transforme { '../assets/pieces/hall.svg': url } en { hall: url }
function parSlug(fichiers: Record<string, string>): Record<string, string> {
  const resultat: Record<string, string> = {}
  for (const [chemin, url] of Object.entries(fichiers)) {
    const slug = chemin.split('/').pop()!.replace('.svg', '')
    resultat[slug] = url
  }
  return resultat
}

const pieces = parSlug(
  import.meta.glob('../assets/pieces/*.svg', { eager: true, query: '?url', import: 'default' }),
)
const ennemis = parSlug(
  import.meta.glob('../assets/ennemis/*.svg', { eager: true, query: '?url', import: 'default' }),
)

const objets = parSlug(
  import.meta.glob('../assets/objets/*.svg', { eager: true, query: '?url', import: 'default' }),
)
const equipements = parSlug(
  import.meta.glob('../assets/equipements/*.svg', { eager: true, query: '?url', import: 'default' }),
)
const enchantements = parSlug(
  import.meta.glob('../assets/enchantements/*.svg', { eager: true, query: '?url', import: 'default' }),
)
// Les fichiers s'appellent cadre-blanc.svg, grade-A.svg, etc.
const cadres = parSlug(
  import.meta.glob('../assets/ui/raretes/*.svg', { eager: true, query: '?url', import: 'default' }),
)
const grades = parSlug(
  import.meta.glob('../assets/ui/grades/*.svg', { eager: true, query: '?url', import: 'default' }),
)

// Une pièce sans illustration retombe sur l'image « pièce inconnue ».
export function pieceUrl(slug: string): string {
  return pieces[slug] ?? pieces['inconnue'] ?? ''
}

export function ennemiUrl(slug: string): string {
  return ennemis[slug] ?? ''
}

export function objetUrl(slug: string): string {
  return objets[slug] ?? ''
}

export function equipementUrl(slug: string): string {
  return equipements[slug] ?? ''
}

export function enchantementUrl(slug: string): string {
  return enchantements[slug] ?? ''
}

// rarete : blanc, vert, bleu, violet, orange, rouge ou divin
export function cadreRareteUrl(rarete: string): string {
  return cadres[`cadre-${rarete}`] ?? ''
}

// grade : D, C, B, A, S ou SS
export function gradeUrl(grade: string): string {
  return grades[`grade-${grade}`] ?? ''
}
