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

// Une pièce sans illustration retombe sur l'image « pièce inconnue ».
export function pieceUrl(slug: string): string {
  return pieces[slug] ?? pieces['inconnue'] ?? ''
}

export function ennemiUrl(slug: string): string {
  return ennemis[slug] ?? ''
}
