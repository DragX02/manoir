CATEGORIES = [
    {
        "id": "observation",
        "nom": "Visuelles et observation",
        "types": [
            {
                "id": "objet_cache",
                "nom": "Objet caché",
                "description": "Un code gravé quelque part dans le décor.",
            },
            {
                "id": "differences",
                "nom": "Différences",
                "description": "Deux vitraux presque identiques.",
            },
            {
                "id": "taquin",
                "nom": "Taquin",
                "description": "Un tableau découpé à remettre en ordre.",
            },
        ],
    },
    {
        "id": "logique",
        "nom": "Mathématiques et logique",
        "types": [
            {
                "id": "suite",
                "nom": "Suite logique",
                "description": "Trouver le nombre suivant.",
            },
            {
                "id": "balance",
                "nom": "Balance",
                "description": "Équilibrer les plateaux.",
            },
            {
                "id": "recipients",
                "nom": "Récipients",
                "description": "Obtenir la quantité exacte de sang.",
            },
            {
                "id": "code",
                "nom": "Code déduit",
                "description": "Déduire la combinaison d'un cadenas.",
            },
            {
                "id": "verite",
                "nom": "Vérité ou mensonge",
                "description": "Des gardiens menteurs et une seule bonne porte.",
            },
        ],
    },
    {
        "id": "mecanismes",
        "nom": "Manipulation et mécanismes",
        "types": [
            {
                "id": "leviers",
                "nom": "Leviers",
                "description": "Reproduire le motif des lanternes.",
            },
            {
                "id": "bougies",
                "nom": "Bougies",
                "description": "Tout éteindre, chaque souffle touche les voisines.",
            },
            {
                "id": "tuyaux",
                "nom": "Tuyaux",
                "description": "Faire couler le sang jusqu'à l'autel.",
            },
        ],
    },
]

TYPES_CONNUS = [type_["id"] for categorie in CATEGORIES for type_ in categorie["types"]]


def nettoyer_types(types):
    return [type_ for type_ in TYPES_CONNUS if type_ in set(types)]
