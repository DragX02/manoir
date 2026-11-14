from .mecaniques import MECANIQUES

FAMILLES = {
    "visuelle": "Visuelles et observation",
    "logique": "Mathématiques et logique",
    "mecanique": "Manipulation et mécanismes",
}

NOMS = {"lights_out": "Bougies", "miroirs": "Miroirs"}

DESCRIPTIONS = {
    "objet_cache": "Un code gravé quelque part dans le décor.",
    "differences": "Deux vitraux presque identiques.",
    "taquin": "Un tableau découpé à remettre en ordre.",
    "suite": "Trouver le nombre suivant.",
    "balance": "Équilibrer les plateaux.",
    "recipients": "Obtenir la quantité exacte de sang.",
    "code_deduit": "Déduire la combinaison d'un cadenas.",
    "verite_mensonge": "Des gardiens menteurs et une seule bonne porte.",
    "leviers": "Reproduire le motif des lanternes.",
    "lights_out": "Tout éteindre, chaque souffle touche les voisines.",
    "tuyaux": "Faire couler le sang jusqu'à l'autel.",
    "miroirs": "Guider le rayon de lune jusqu'au cristal.",
}

CATEGORIES = [
    {
        "id": famille,
        "nom": nom,
        "types": [
            {
                "id": m.slug,
                "nom": NOMS.get(m.slug, m.nom),
                "description": DESCRIPTIONS[m.slug],
            }
            for m in MECANIQUES.values()
            if m.famille == famille
        ],
    }
    for famille, nom in FAMILLES.items()
]

TYPES_CONNUS = list(MECANIQUES)


def nettoyer_types(types):
    demandes = set(types)
    return [type_ for type_ in TYPES_CONNUS if type_ in demandes]
