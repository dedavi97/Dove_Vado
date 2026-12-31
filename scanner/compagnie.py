"""I nomi delle compagnie che omaxim da' solo come sigla, scritti a mano dopo averli controllati.

Un nome che arriva da omaxim vince sempre su questi. Una sigla che non e' ne' qui ne' li' resta sigla.
"""
NOMI = {
    "ATV": "Avanti Air",  # vola per Air Uniqon da Friedrichshafen
    "B0": "La Compagnie",
    "CD": "Corendon Dutch Airlines",
    "EDC": "Air Charter Scotland",
    "FNA": "Norlandair",
    "GPX": "GP Aviation",
    "HBR": "Hebridean Air Services",
    "TOM": "TUI Airways",
    "X9": "Avion Express",
}
# La stessa compagnia con due sigle. Hebridean usa la licenza di Directflight: omaxim scrive ogni suo volo due volte,
# DCT502 e HBR502. I voli di Wick li fa solo Air Charter Scotland, a volte come 3B e a volte come EDC.
UNITE = {"DCT": "HBR", "3B": "EDC"}


def sigla_unica(sigla):
    return UNITE.get(sigla, sigla)


def numero_unico(sigla, numero):
    """"DCT502" -> "HBR502": cosi' lo stesso volo scritto due volte si riconosce."""
    if sigla in UNITE and str(numero).startswith(sigla):
        return UNITE[sigla] + numero[len(sigla):]
    return numero


def unisci_sigle(compagnie):
    """Le compagnie di una rotta gia' salvata, con una voce sola per compagnia."""
    viste = {}
    for c in compagnie:
        sigla = sigla_unica(c["iata"])
        viste.setdefault(sigla or c.get("nome"), {**c, "iata": sigla})
    return list(viste.values())
