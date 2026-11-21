from ninja import Schema


class ErreurValidationSchema(Schema):
    detail: str
    erreurs: dict[str, list[str]]


def corps_422(erreurs):
    return {"detail": "Données invalides.", "erreurs": erreurs}
