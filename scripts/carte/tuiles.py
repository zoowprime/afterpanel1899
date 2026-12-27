"""Découpe la carte de Red Dead Redemption 2 pour le panel.

  python3 scripts/carte/tuiles.py <dossier des tuiles>      (pip install pillow)

Dossier attendu : <niveau>/<x>_<y>.jpg, 256 px par tuile, niveaux 2 à 8, comme public/imgs/tiles de
https://github.com/the0neWhoKnocks/red-dead-redemption-2-map. L'image de la carte appartient à Rockstar Games.
Écrit public/carte/<z>/<x>/<y>.webp (tuiles de 512 px) dans le cadre CADRE.
"""
import os, shutil, sys
from multiprocessing import Pool
from PIL import Image, UnidentifiedImageError

# Partie utile de la carte d'origine (gauche, haut, droite, bas), de 0 à 1. Le reste est du papier vide.
# Mêmes nombres dans DEFAULT_MAP (src/lib/carte.js). Des multiples de 1/64 gardent des pixels entiers.
CADRE = (0.0, 0.03125, 0.9375, 0.75)
SORTIE = os.path.join(os.path.dirname(__file__), '../../public/carte')
QUALITE = {0: 80, 1: 80, 2: 78, 3: 74, 4: 66, 5: 55, 6: 42}


def assemble(dossier, niveau, boite=None):
    """Colle les tuiles d'un niveau. boite : (x0, y0, x1, y1) en pixels de ce niveau."""
    cote = 256 << niveau
    x0, y0, x1, y1 = boite or (0, 0, cote, cote)
    im = Image.new('RGB', (x1 - x0, y1 - y0), (210, 182, 143))
    for tx in range(x0 // 256, (x1 + 255) // 256):
        for ty in range(y0 // 256, (y1 + 255) // 256):
            f = f'{dossier}/{niveau}/{tx}_{ty}.jpg'
            try:
                tuile = Image.open(f).convert('RGB')
            except (FileNotFoundError, UnidentifiedImageError):
                # Tuile abîmée (7/86_32 l'est) : on agrandit celle du niveau d'avant.
                parent = Image.open(f'{dossier}/{niveau - 1}/{tx // 2}_{ty // 2}.jpg').convert('RGB')
                gx, gy = tx % 2 * 128, ty % 2 * 128
                tuile = parent.resize((256, 256), Image.BICUBIC, (gx, gy, gx + 128, gy + 128))
            im.paste(tuile, (tx * 256 - x0, ty * 256 - y0))
    return im


def colonne(args):
    dossier, z, x, larg, haut = args
    cote = 512 << z
    source = max(2, z + 1)  # niveau d'origine qui a la même finesse (le premier est le 2)
    k = (256 << source) // cote
    ox, oy = round(CADRE[0] * cote), round(CADRE[1] * cote)
    os.makedirs(f'{SORTIE}/{z}/{x}', exist_ok=True)
    n = 0
    for y in range((haut + 511) // 512):
        b = (ox + x * 512, oy + y * 512, ox + min(larg, (x + 1) * 512), oy + min(haut, (y + 1) * 512))
        # Une tuile du bord est complétée avec la couleur du papier.
        im = Image.new('RGB', (512, 512), (210, 182, 143))
        im.paste(assemble(dossier, source, tuple(v * k for v in b)).resize((b[2] - b[0], b[3] - b[1]), Image.LANCZOS), (0, 0))
        im.save(f'{SORTIE}/{z}/{x}/{y}.webp', quality=QUALITE[z], method=4)
        n += 1
    return n


def main():
    shutil.rmtree(SORTIE, ignore_errors=True)
    taches = []
    for z in QUALITE:
        cote = 512 << z
        larg, haut = round((CADRE[2] - CADRE[0]) * cote), round((CADRE[3] - CADRE[1]) * cote)
        print(z, larg, haut)
        taches += [(sys.argv[1], z, x, larg, haut) for x in range((larg + 511) // 512)]
    with Pool() as p:
        print(sum(p.imap_unordered(colonne, taches)), 'tuiles')


if __name__ == '__main__':
    main()
