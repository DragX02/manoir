import itertools
import random
from collections import deque
from dataclasses import dataclass, field

IMAGES = [
    "hall",
    "salon",
    "cuisine",
    "serre",
    "cave",
    "bibliotheque",
    "bureau",
    "couloir",
    "chambre",
    "grenier",
]
ICONES = [
    "bougeoir",
    "cle-laiton",
    "medaillon",
    "loupe",
    "couteau",
    "lanterne",
    "manivelle",
    "allumettes",
    "photographie",
    "parapluie",
    "tisonnier",
    "marque-page",
    "grande-cle",
    "cle-grenier",
]

N, E, S, O = 1, 2, 4, 8
DIRECTIONS = {N: (0, -1), E: (1, 0), S: (0, 1), O: (-1, 0)}
OPPOSE = {N: S, S: N, E: O, O: E}
FORMES = {"droit": N | S, "coude": N | E, "te": N | E | S}


@dataclass
class Enigme:
    type: str
    niveau: int
    public: dict
    solution: dict
    noms: int = 0
    resume_ia: str = ""
    reponse_secrete: list[str] = field(default_factory=list)


def borne(niveau: int, bas: int, haut: int, pas: float = 1.0) -> int:
    return max(bas, min(haut, bas + int((niveau - 1) * pas)))


def objet_cache(niveau, rnd):
    longueur = 3 if niveau < 4 else 4
    code = "".join(str(rnd.randint(0, 9)) for _ in range(longueur))
    rayon = max(2.0, 6.0 - niveau * 0.45)
    public = {
        "image": rnd.choice(IMAGES),
        "x": round(rnd.uniform(8, 92), 1),
        "y": round(rnd.uniform(10, 88), 1),
        "rayon": round(rayon, 1),
        "longueur": longueur,
        "opacite": round(max(0.12, 0.45 - niveau * 0.04), 2),
    }
    public["code"] = code
    return Enigme(
        "objet_cache",
        niveau,
        public,
        {"code": code},
        0,
        f"Un code de {longueur} chiffres est gravé discrètement quelque part dans le décor.",
        [code],
    )


def verifier_objet_cache(e, r):
    return str(r.get("code", "")).strip() == e.solution["code"]


def differences(niveau, rnd):
    taille = borne(niveau, 4, 7, 0.4)
    nombre = borne(niveau, 3, 7, 0.5)
    gauche = [rnd.randrange(len(ICONES)) for _ in range(taille * taille)]
    droite = list(gauche)
    cases = sorted(rnd.sample(range(taille * taille), nombre))
    for c in cases:
        droite[c] = rnd.choice([i for i in range(len(ICONES)) if i != gauche[c]])
    public = {
        "taille": taille,
        "nombre": nombre,
        "icones": ICONES,
        "gauche": gauche,
        "droite": droite,
    }
    return Enigme(
        "differences",
        niveau,
        public,
        {"cases": cases},
        0,
        f"Deux vitraux presque identiques de {taille} sur {taille} cases cachent {nombre} différences.",
    )


def verifier_differences(e, r):
    return sorted(set(r.get("cases", []))) == e.solution["cases"]


def taquin(niveau, rnd):
    taille = 3 if niveau < 5 else 4
    grille = list(range(1, taille * taille)) + [0]
    vide = len(grille) - 1
    precedent = -1
    deplaces = []
    for _ in range(20 + niveau * 12):
        x, y = vide % taille, vide // taille
        voisins = [
            (x + dx) + (y + dy) * taille
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
            if 0 <= x + dx < taille and 0 <= y + dy < taille
        ]
        voisins = [v for v in voisins if v != precedent] or voisins
        v = rnd.choice(voisins)
        deplaces.append(grille[v])
        grille[vide], grille[v] = grille[v], grille[vide]
        precedent, vide = vide, v
    if grille == list(range(1, taille * taille)) + [0]:
        return taquin(niveau, rnd)
    public = {"taille": taille, "image": rnd.choice(IMAGES), "grille": grille}
    return Enigme(
        "taquin",
        niveau,
        public,
        {"coups": deplaces[::-1]},
        0,
        f"Un tableau découpé en {taille * taille - 1} carreaux mélangés.",
    )


def verifier_taquin(e, r):
    taille = e.public["taille"]
    grille = list(e.public["grille"])
    for tuile in r.get("coups", []):
        if tuile not in grille or tuile == 0:
            return False
        i, v = grille.index(tuile), grille.index(0)
        if abs(i % taille - v % taille) + abs(i // taille - v // taille) != 1:
            return False
        grille[i], grille[v] = 0, tuile
    return grille == list(range(1, taille * taille)) + [0]


def suite(niveau, rnd):
    regles = [
        ("ajouter", lambda a, i, p: a + p, "on ajoute toujours le même nombre"),
        (
            "multiplier",
            lambda a, i, p: a * p,
            "chaque terme est multiplié par le même nombre",
        ),
        (
            "croissant",
            lambda a, i, p: a + p + i,
            "l'écart grandit de un à chaque terme",
        ),
        ("carres", lambda a, i, p: (i + p) ** 2, "ce sont des carrés successifs"),
        (
            "alterne",
            lambda a, i, p: a + (p if i % 2 == 0 else -1),
            "on avance puis on recule d'un pas",
        ),
        ("fibonacci", None, "chaque terme est la somme des deux précédents"),
        (
            "double_plus",
            lambda a, i, p: a * 2 + p,
            "on double puis on ajoute le même nombre",
        ),
    ]
    disponibles = regles[: borne(niveau, 2, len(regles), 0.6)]
    nom, fn, resume = rnd.choice(disponibles)
    longueur = 5 if niveau < 6 else 4
    if nom == "fibonacci":
        termes = [rnd.randint(1, 4), rnd.randint(2, 6)]
        while len(termes) < longueur + 1:
            termes.append(termes[-1] + termes[-2])
    else:
        p = {
            "ajouter": rnd.randint(2, 9),
            "multiplier": rnd.randint(2, 3),
            "croissant": rnd.randint(1, 4),
            "carres": rnd.randint(1, 5),
            "alterne": rnd.randint(3, 7),
            "double_plus": rnd.randint(1, 5),
        }[nom]
        termes = [(p * p if nom == "carres" else rnd.randint(1, 9))]
        for i in range(1, longueur + 1):
            termes.append(fn(termes[-1], i, p))
    public = {"termes": termes[:-1]}
    return Enigme(
        "suite",
        niveau,
        public,
        {"valeur": termes[-1]},
        0,
        f"Suite de nombres gravée : {', '.join(map(str, termes[:-1]))}, puis un emplacement vide. Règle : {resume}.",
        [str(termes[-1])],
    )


def verifier_suite(e, r):
    try:
        return int(str(r.get("valeur", "")).strip()) == e.solution["valeur"]
    except ValueError:
        return False


def balance(niveau, rnd):
    nombre = borne(niveau, 4, 8, 0.5)
    masses = [rnd.randint(1, 6 + niveau * 2) for _ in range(nombre)]
    taille_choix = borne(niveau, 2, 4, 0.35)
    choix = sorted(rnd.sample(range(nombre), taille_choix))
    cible = sum(masses[i] for i in choix)
    gauche = []
    reste = cible
    while reste > 0:
        m = min(reste, rnd.randint(max(1, cible // 3), max(1, cible // 2 + 1)))
        gauche.append(m)
        reste -= m
    objets = [{"id": i, "masse": m} for i, m in enumerate(masses)]
    public = {"gauche": gauche, "objets": objets}
    return Enigme(
        "balance",
        niveau,
        public,
        {"choix": choix},
        nombre,
        f"Une balance : le plateau gauche porte {cible} au total. Il faut poser sur le plateau droit des objets parmi {nombre} pour l'équilibrer.",
    )


def verifier_balance(e, r):
    ids = r.get("choix", [])
    if len(set(ids)) != len(ids) or any(
        not isinstance(i, int) or not 0 <= i < len(e.public["objets"]) for i in ids
    ):
        return False
    return ids != [] and sum(e.public["objets"][i]["masse"] for i in ids) == sum(
        e.public["gauche"]
    )


def appliquer_recipients(capacites, etat, coup):
    etat = list(etat)
    a = coup.get("action")
    if a == "remplir":
        etat[coup["r"]] = capacites[coup["r"]]
    elif a == "vider":
        etat[coup["r"]] = 0
    elif a == "verser":
        de, vers = coup["de"], coup["vers"]
        if de == vers:
            return None
        q = min(etat[de], capacites[vers] - etat[vers])
        etat[de] -= q
        etat[vers] += q
    else:
        return None
    return tuple(etat)


def coups_recipients(n):
    for r in range(n):
        yield {"action": "remplir", "r": r}
        yield {"action": "vider", "r": r}
    for de in range(n):
        for vers in range(n):
            if de != vers:
                yield {"action": "verser", "de": de, "vers": vers}


def resoudre_recipients(capacites, cible):
    depart = tuple(0 for _ in capacites)
    vus, file = {depart: []}, deque([depart])
    while file:
        etat = file.popleft()
        if cible in etat:
            return vus[etat]
        for c in coups_recipients(len(capacites)):
            suivant = appliquer_recipients(capacites, etat, c)
            if suivant and suivant not in vus:
                vus[suivant] = vus[etat] + [c]
                file.append(suivant)
    return None


def recipients(niveau, rnd):
    minimum = borne(niveau, 4, 8, 0.5)
    for _ in range(200):
        n = 2 if niveau < 6 else 3
        capacites = sorted(rnd.sample(range(2, 10 + niveau), n))
        cible = rnd.randint(1, max(capacites) - 1)
        if cible in capacites:
            continue
        chemin = resoudre_recipients(capacites, cible)
        if chemin and len(chemin) >= minimum:
            return Enigme(
                "recipients",
                niveau,
                {"capacites": capacites, "cible": cible},
                {"coups": chemin},
                n,
                f"Des récipients de {', '.join(map(str, capacites))} litres, une fontaine et un égout. Il faut obtenir exactement {cible} litres dans l'un d'eux.",
            )
    return recipients(max(1, niveau - 1), rnd)


def verifier_recipients(e, r):
    capacites = e.public["capacites"]
    etat = tuple(0 for _ in capacites)
    for c in r.get("coups", []):
        etat = appliquer_recipients(capacites, etat, c)
        if etat is None:
            return False
    return e.public["cible"] in etat


def retour(code, essai):
    bien = sum(a == b for a, b in zip(code, essai))
    mal = len(set(code) & set(essai)) - bien
    return bien, mal


def code_deduit(niveau, rnd):
    longueur = 3 if niveau < 5 else 4
    tous = ["".join(p) for p in itertools.permutations("0123456789", longueur)]
    code = rnd.choice(tous)
    indices, possibles = [], tous
    while len(possibles) > 1:
        essai = rnd.choice(
            [t for t in tous if t != code and t not in [i["essai"] for i in indices]]
        )
        bien, mal = retour(code, essai)
        reste = [p for p in possibles if retour(p, essai) == (bien, mal)]
        if len(reste) < len(possibles):
            indices.append({"essai": essai, "bien": bien, "mal": mal})
            possibles = reste
    public = {"longueur": longueur, "indices": indices}
    return Enigme(
        "code_deduit",
        niveau,
        public,
        {"code": code},
        len(indices),
        f"Un cadenas à {longueur} chiffres différents. {len(indices)} essais ratés sont notés avec, pour chacun, les chiffres bien placés et mal placés.",
        [code],
    )


def verifier_code_deduit(e, r):
    return str(r.get("code", "")).strip() == e.solution["code"]


PORTES = ["gauche", "centre", "droite"]


def verite_mensonge(niveau, rnd):
    gardiens = 2 if niveau < 4 else 3
    portes = 2 if niveau < 3 else 3
    for _ in range(500):
        menteurs = [rnd.random() < 0.5 for _ in range(gardiens)]
        if not any(menteurs) or all(menteurs):
            continue
        sure = rnd.randrange(portes)
        declarations = []
        for g in range(gardiens):
            sincere = not menteurs[g]
            candidates = []
            for p in range(portes):
                candidates.append(({"type": "porte_sure", "porte": p}, p == sure))
                candidates.append(({"type": "porte_mort", "porte": p}, p != sure))
            for autre in range(gardiens):
                if autre != g:
                    candidates.append(
                        ({"type": "ment", "gardien": autre}, menteurs[autre])
                    )
                    candidates.append(
                        ({"type": "sincere", "gardien": autre}, not menteurs[autre])
                    )
            candidates.append(({"type": "un_menteur"}, any(menteurs)))
            valides = [c for c, v in candidates if v == sincere]
            declarations.append(rnd.choice(valides))
        solutions = set()
        for monde in itertools.product([False, True], repeat=gardiens):
            if not any(monde):
                continue
            for p in range(portes):
                if all(
                    evaluer(d, monde, p) == (not monde[g])
                    for g, d in enumerate(declarations)
                ):
                    solutions.add(p)
        if solutions == {sure}:
            public = {
                "gardiens": gardiens,
                "portes": [
                    PORTES[i] if portes == 3 else ["gauche", "droite"][i]
                    for i in range(portes)
                ],
                "declarations": declarations,
            }
            return Enigme(
                "verite_mensonge",
                niveau,
                public,
                {"porte": sure},
                gardiens,
                f"{gardiens} gardiens devant {portes} portes ; une seule mène dehors. Certains gardiens mentent toujours, les autres disent toujours la vérité, et il y a au moins un menteur.",
            )
    return verite_mensonge(niveau, rnd)


def evaluer(d, menteurs, sure):
    t = d["type"]
    if t == "porte_sure":
        return d["porte"] == sure
    if t == "porte_mort":
        return d["porte"] != sure
    if t == "ment":
        return menteurs[d["gardien"]]
    if t == "sincere":
        return not menteurs[d["gardien"]]
    return any(menteurs)


def verifier_verite_mensonge(e, r):
    return r.get("porte") == e.solution["porte"]


def leviers(niveau, rnd):
    n = borne(niveau, 3, 6, 0.4)
    m = borne(niveau, 3, 6, 0.4)
    while True:
        effets = [
            sorted(rnd.sample(range(m), rnd.randint(1, min(3, m)))) for _ in range(n)
        ]
        etats = [rnd.randint(0, 1) for _ in range(n)]
        if sum(etats) < max(2, niveau // 3):
            continue
        cible = [0] * m
        for i, e in enumerate(effets):
            if etats[i]:
                for l in e:
                    cible[l] ^= 1
        if any(cible):
            break
    public = {"leviers": n, "lampes": m, "effets": effets, "cible": cible}
    return Enigme(
        "leviers",
        niveau,
        public,
        {"etats": etats},
        0,
        f"{n} leviers commandent {m} lanternes ; chaque levier allume ou éteint certaines d'entre elles. Il faut reproduire le motif gravé au-dessus.",
    )


def verifier_leviers(e, r):
    etats = r.get("etats", [])
    if len(etats) != e.public["leviers"]:
        return False
    lampes = [0] * e.public["lampes"]
    for i, effet in enumerate(e.public["effets"]):
        if etats[i]:
            for l in effet:
                lampes[l] ^= 1
    return lampes == e.public["cible"]


def basculer(grille, taille, i):
    x, y = i % taille, i // taille
    for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
        if 0 <= x + dx < taille and 0 <= y + dy < taille:
            grille[(x + dx) + (y + dy) * taille] ^= 1


def lights_out(niveau, rnd):
    taille = borne(niveau, 3, 5, 0.3)
    grille = [0] * (taille * taille)
    appuis = rnd.sample(
        range(taille * taille), borne(niveau, 3, taille * taille // 2, 0.8)
    )
    for i in appuis:
        basculer(grille, taille, i)
    if not any(grille):
        return lights_out(niveau, rnd)
    return Enigme(
        "lights_out",
        niveau,
        {"taille": taille, "grille": grille},
        {"appuis": sorted(appuis)},
        0,
        f"Une grille de {taille} sur {taille} bougies ; souffler sur une bougie inverse aussi ses voisines. Il faut toutes les éteindre.",
    )


def verifier_lights_out(e, r):
    taille = e.public["taille"]
    grille = list(e.public["grille"])
    for i in r.get("appuis", []):
        if not 0 <= i < taille * taille:
            return False
        basculer(grille, taille, i)
    return not any(grille)


def ouvertures(forme, rotation):
    masque = FORMES[forme]
    for _ in range(rotation % 4):
        masque = ((masque << 1) | (masque >> 3)) & 15
    return masque


def relie(largeur, hauteur, source, sortie, pieces, rotations):
    if (
        not ouvertures(pieces[source * largeur]["type"], rotations[source * largeur])
        & O
    ):
        return False
    vus, file = {(0, source)}, deque([(0, source)])
    while file:
        x, y = file.popleft()
        o = ouvertures(pieces[x + y * largeur]["type"], rotations[x + y * largeur])
        if (x, y) == (largeur - 1, sortie) and o & E:
            return True
        for d, (dx, dy) in DIRECTIONS.items():
            vx, vy = x + dx, y + dy
            if (
                o & d
                and 0 <= vx < largeur
                and 0 <= vy < hauteur
                and (vx, vy) not in vus
                and ouvertures(
                    pieces[vx + vy * largeur]["type"], rotations[vx + vy * largeur]
                )
                & OPPOSE[d]
            ):
                vus.add((vx, vy))
                file.append((vx, vy))
    return False


def forme_pour(masque):
    for forme in ("droit", "coude", "te"):
        for r in range(4):
            if ouvertures(forme, r) == masque:
                return forme, r
    return None


def tuyaux(niveau, rnd):
    largeur = borne(niveau, 4, 7, 0.4)
    hauteur = borne(niveau, 3, 6, 0.35)
    source = rnd.randrange(hauteur)
    sortie = rnd.randrange(hauteur)
    for _ in range(400):
        chemin = [(0, source)]
        vus = {(0, source)}
        while chemin[-1] != (largeur - 1, sortie) and len(chemin) < largeur * hauteur:
            x, y = chemin[-1]
            options = [
                (x + dx, y + dy)
                for dx, dy in ((1, 0), (0, 1), (0, -1))
                if 0 <= x + dx < largeur
                and 0 <= y + dy < hauteur
                and (x + dx, y + dy) not in vus
            ]
            if not options:
                break
            poids = [3 if o[0] > x else 1 for o in options]
            suivant = rnd.choices(options, poids)[0]
            chemin.append(suivant)
            vus.add(suivant)
        if chemin[-1] == (largeur - 1, sortie):
            break
    masques = [0] * (largeur * hauteur)
    masques[source * largeur] |= O
    masques[(largeur - 1) + sortie * largeur] |= E
    for (x1, y1), (x2, y2) in itertools.pairwise(chemin):
        for d, (dx, dy) in DIRECTIONS.items():
            if (x1 + dx, y1 + dy) == (x2, y2):
                masques[x1 + y1 * largeur] |= d
                masques[x2 + y2 * largeur] |= OPPOSE[d]
    pieces, solution = [], []
    for i, m in enumerate(masques):
        if m:
            forme, r = forme_pour(m) or ("te", 0)
        else:
            forme, r = rnd.choice(["droit", "coude", "coude", "te"]), rnd.randrange(4)
        pieces.append({"type": forme})
        solution.append(r)
    depart = [rnd.randrange(4) for _ in pieces]
    if relie(largeur, hauteur, source, sortie, pieces, depart):
        depart[source * largeur] = (depart[source * largeur] + 1) % 4
    public = {
        "largeur": largeur,
        "hauteur": hauteur,
        "source": source,
        "sortie": sortie,
        "pieces": pieces,
        "rotations": depart,
    }
    return Enigme(
        "tuyaux",
        niveau,
        public,
        {"rotations": solution},
        0,
        f"Un réseau de {largeur} sur {hauteur} tuyaux de cuivre ; il faut faire couler le sang de la cuve jusqu'à l'autel en tournant les pièces.",
    )


def verifier_tuyaux(e, r):
    p = e.public
    rotations = r.get("rotations", [])
    return len(rotations) == len(p["pieces"]) and relie(
        p["largeur"], p["hauteur"], p["source"], p["sortie"], p["pieces"], rotations
    )


def tracer(largeur, hauteur, ligne, miroirs, sens, cible):
    table = {(m["x"], m["y"]): s for m, s in zip(miroirs, sens)}
    x, y, dx, dy = -1, ligne, 1, 0
    vus = set()
    parcours = []
    while True:
        x, y = x + dx, y + dy
        if not (0 <= x < largeur and 0 <= y < hauteur):
            return False, parcours
        parcours.append((x, y))
        if (x, y) == (cible["x"], cible["y"]):
            return True, parcours
        if (x, y, dx, dy) in vus:
            return False, parcours
        vus.add((x, y, dx, dy))
        s = table.get((x, y))
        if s == "/":
            dx, dy = -dy, -dx
        elif s == "\\":
            dx, dy = dy, dx


def miroirs(niveau, rnd):
    largeur = borne(niveau, 5, 8, 0.4)
    hauteur = borne(niveau, 4, 7, 0.4)
    tournants = borne(niveau, 2, 6, 0.5)
    for _ in range(500):
        ligne = rnd.randrange(hauteur)
        x, y, dx, dy = -1, ligne, 1, 0
        occupes, places = set(), []
        ok = True
        for t in range(tournants + 1):
            pas = rnd.randint(1, 4)
            for _ in range(pas):
                x, y = x + dx, y + dy
                if not (0 <= x < largeur and 0 <= y < hauteur) or (x, y) in occupes:
                    ok = False
                    break
                occupes.add((x, y))
            if not ok:
                break
            if t < tournants:
                ndx, ndy = rnd.choice([(-dy, -dx), (dy, dx)])
                places.append(
                    {"x": x, "y": y, "sens": "/" if (ndx, ndy) == (-dy, -dx) else "\\"}
                )
                dx, dy = ndx, ndy
        if not ok or len(places) != tournants:
            continue
        cible = {"x": x, "y": y}
        if cible in [{"x": p["x"], "y": p["y"]} for p in places]:
            continue
        leurres = []
        libres = [
            (i, j)
            for i in range(largeur)
            for j in range(hauteur)
            if (i, j) not in occupes
        ]
        for i, j in rnd.sample(libres, min(len(libres), borne(niveau, 1, 4, 0.4))):
            leurres.append({"x": i, "y": j, "sens": rnd.choice(["/", "\\"])})
        tous = places + leurres
        rnd.shuffle(tous)
        solution = [m["sens"] for m in tous]
        if not tracer(largeur, hauteur, ligne, tous, solution, cible)[0]:
            continue
        depart = [rnd.choice(["/", "\\"]) for _ in tous]
        if tracer(largeur, hauteur, ligne, tous, depart, cible)[0]:
            continue
        public = {
            "largeur": largeur,
            "hauteur": hauteur,
            "ligne": ligne,
            "cible": cible,
            "miroirs": [{"x": m["x"], "y": m["y"]} for m in tous],
            "sens": depart,
        }
        return Enigme(
            "miroirs",
            niveau,
            public,
            {"sens": solution},
            0,
            f"Un rayon de lune entre par une meurtrière ; {len(tous)} miroirs pivotants doivent le guider jusqu'au cristal qui ouvre la porte.",
        )
    return miroirs(max(1, niveau - 1), rnd)


def verifier_miroirs(e, r):
    p = e.public
    sens = r.get("sens", [])
    if len(sens) != len(p["miroirs"]) or any(s not in ("/", "\\") for s in sens):
        return False
    return tracer(
        p["largeur"], p["hauteur"], p["ligne"], p["miroirs"], sens, p["cible"]
    )[0]


@dataclass
class Mecanique:
    slug: str
    nom: str
    famille: str
    points: int
    generer: callable
    verifier: callable
    noms_de: str = ""


MECANIQUES = {
    m.slug: m
    for m in [
        Mecanique(
            "objet_cache",
            "Objet caché",
            "visuelle",
            80,
            objet_cache,
            verifier_objet_cache,
        ),
        Mecanique(
            "differences",
            "Différences",
            "visuelle",
            90,
            differences,
            verifier_differences,
        ),
        Mecanique("taquin", "Taquin", "visuelle", 120, taquin, verifier_taquin),
        Mecanique("suite", "Suite logique", "logique", 80, suite, verifier_suite),
        Mecanique(
            "balance",
            "Balance",
            "logique",
            100,
            balance,
            verifier_balance,
            "objets posés près de la balance",
        ),
        Mecanique(
            "recipients",
            "Récipients",
            "logique",
            120,
            recipients,
            verifier_recipients,
            "récipients",
        ),
        Mecanique(
            "code_deduit",
            "Code déduit",
            "logique",
            110,
            code_deduit,
            verifier_code_deduit,
            "supports où sont notés les essais (papier, mur, os…)",
        ),
        Mecanique(
            "verite_mensonge",
            "Vérité ou mensonge",
            "logique",
            130,
            verite_mensonge,
            verifier_verite_mensonge,
            "gardiens",
        ),
        Mecanique("leviers", "Leviers", "mecanique", 90, leviers, verifier_leviers),
        Mecanique(
            "lights_out",
            "Bougies (Lights Out)",
            "mecanique",
            110,
            lights_out,
            verifier_lights_out,
        ),
        Mecanique("tuyaux", "Tuyaux", "mecanique", 120, tuyaux, verifier_tuyaux),
        Mecanique(
            "miroirs", "Miroirs et rayon", "mecanique", 130, miroirs, verifier_miroirs
        ),
    ]
}


def generer(type_enigme: str, niveau: int, graine: int) -> Enigme:
    return MECANIQUES[type_enigme].generer(
        max(1, min(10, niveau)), random.Random(graine)
    )


def verifier(enigme: Enigme, reponse: dict) -> bool:
    try:
        return bool(MECANIQUES[enigme.type].verifier(enigme, reponse))
    except (KeyError, TypeError, ValueError, IndexError, AttributeError):
        return False


def points(enigme: Enigme, indices_utilises: int) -> int:
    base = MECANIQUES[enigme.type].points * (1 + 0.25 * (enigme.niveau - 1))
    return round(base * max(0.25, 1 - 0.2 * indices_utilises))
