import random
from collections import deque

from .regles import ETOFFES

DIRECTIONS = {"n": (0, -1), "s": (0, 1), "e": (1, 0), "o": (-1, 0)}
OPPOSE = {"n": "s", "s": "n", "e": "o", "o": "e"}


def creuser(largeur: int, hauteur: int, hasard: random.Random) -> list[list[dict]]:
    grille = [[{"x": x, "y": y, "murs": {"n": True, "s": True, "e": True, "o": True}} for x in range(largeur)] for y in range(hauteur)]
    visites = {(0, 0)}
    pile = [(0, 0)]
    while pile:
        x, y = pile[-1]
        voisins = []
        for direction, (dx, dy) in DIRECTIONS.items():
            nx, ny = x + dx, y + dy
            if 0 <= nx < largeur and 0 <= ny < hauteur and (nx, ny) not in visites:
                voisins.append((direction, nx, ny))
        if not voisins:
            pile.pop()
            continue
        direction, nx, ny = hasard.choice(voisins)
        grille[y][x]["murs"][direction] = False
        grille[ny][nx]["murs"][OPPOSE[direction]] = False
        visites.add((nx, ny))
        pile.append((nx, ny))
    return grille


def distances(grille: list[list[dict]]) -> dict[tuple[int, int], int]:
    resultat = {(0, 0): 0}
    file = deque([(0, 0)])
    while file:
        x, y = file.popleft()
        for direction, (dx, dy) in DIRECTIONS.items():
            if grille[y][x]["murs"][direction]:
                continue
            suivant = (x + dx, y + dy)
            if suivant not in resultat:
                resultat[suivant] = resultat[(x, y)] + 1
                file.append(suivant)
    return resultat


def est_cul_de_sac(cellule: dict) -> bool:
    return sum(cellule["murs"].values()) == 3


def generer_labyrinthe(largeur: int = 9, hauteur: int = 9, graine: int = 0, nb_sous_boss: int = 3, nb_caches: int = 2) -> dict:
    hasard = random.Random(graine)
    grille = creuser(largeur, hauteur, hasard)
    dist = distances(grille)
    boss = max(dist, key=dist.get)
    culs = [p for p in dist if p not in ((0, 0), boss) and est_cul_de_sac(grille[p[1]][p[0]])]
    culs.sort(key=lambda p: -dist[p])
    autres = [p for p in sorted(dist, key=lambda p: -dist[p]) if p not in ((0, 0), boss) and p not in culs]
    candidats = culs + autres
    salles = [{"id": "depart", "x": 0, "y": 0, "role": "depart"}]
    for i, (x, y) in enumerate(candidats[:nb_sous_boss], start=1):
        salles.append({"id": f"s{i}", "x": x, "y": y, "role": "sous_boss"})
    culs_restants = [p for p in culs if p not in candidats[:nb_sous_boss]]
    caches = hasard.sample(culs_restants, min(nb_caches, len(culs_restants)))
    for i, (x, y) in enumerate(caches, start=1):
        salles.append({"id": f"c{i}", "x": x, "y": y, "role": "cache", "etoffe": sorted(ETOFFES)[(i - 1) % len(ETOFFES)]})
    reste = [p for p in candidats[nb_sous_boss:] if p not in caches]
    for i, (x, y) in enumerate(hasard.sample(reste, min(2, len(reste))), start=1):
        salles.append({"id": f"t{i}", "x": x, "y": y, "role": "tresor"})
    salles.append({"id": "boss", "x": boss[0], "y": boss[1], "role": "boss"})
    return {"graine": graine, "largeur": largeur, "hauteur": hauteur, "cellules": grille, "salles": salles}
