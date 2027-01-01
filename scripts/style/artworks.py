"""Prépare les artworks officiels de Red Dead Redemption 2 (© Rockstar Games) pour le panel.
python3 scripts/style/artworks.py <dossier des originaux>  ->  public/rdr2/*.webp (1600 px de large)
Les originaux viennent de https://www.gtabase.com/red-dead-redemption-2/artworks/ . Les citations et les noms
imprimés à droite des portraits sont effacés : le panel affiche son propre texte à cet endroit.
Demande opencv-python-headless et numpy."""
import sys
from pathlib import Path
import cv2
import numpy as np

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2] / 'public' / 'rdr2'
P = 'RDR2_Artwork_Characters_'
# nom : (fichier, début du texte en % de la largeur ou None, recadrage haut/bas en %)
IMAGES = {
    'pearson': (P + 'Pearson-2237-1600.jpg', .505, (0, 1)),
    'micah': (P + 'MicahBell-2238-1600.jpg', .505, (0, 1)),
    'mary-beth': (P + 'MaryBethGaskill-2249-1600.jpg', .505, (0, 1)),
    'strauss': (P + 'LeopoldStrauss-2241-1600.jpg', .505, (0, 1)),
    'hosea': (P + 'HoseaMatthews-2234-1600.jpg', .52, (0, 1)),
    'dutch': (P + 'Dutch-2233-1600.jpg', .505, (0, 1)),
    'negociant': ('trader.jpg', .55, (0, 1)),
    'lanterne': ('collector.jpg', .58, (0, 1)),
    'chasseuse': ('chasseur.jpg', .6, (0, 1)),
    'arthur': ('RDR_2_Artwork_OfficialArtBackground-1834-1600.jpg', None, (0, 1)),
    'bande': ('RDR_2_Artwork_RedDeadRedemption2-1832-1600.jpg', .88, (.44, .9)),
    'poker': ('poker.jpg', None, (0, 1)),
}

for nom, (fichier, x, (haut, bas)) in IMAGES.items():
    im = cv2.imread(str(SRC / fichier))
    h, w = im.shape[:2]
    im = im[int(h * haut):int(h * bas)]
    im = cv2.resize(im, (1600, round(im.shape[0] * 1600 / w)), interpolation=cv2.INTER_AREA)
    if x:
        # Le décor est rouge ou orange : tout ce qui a du bleu est du texte.
        masque = (im[..., 0] > 75).astype('uint8') * 255
        masque[:, :int(1600 * x)] = 0
        if nom == 'hosea':
            masque[int(im.shape[0] * .575):, :1100] = 0  # le canon de sa carabine
        masque = cv2.dilate(masque, np.ones((11, 11), 'uint8'))
        im = cv2.inpaint(im, masque, 7, cv2.INPAINT_TELEA)
    cv2.imwrite(str(OUT / f'{nom}.webp'), im, [cv2.IMWRITE_WEBP_QUALITY, 80])
