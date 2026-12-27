"""Contours des cinq comtés, relevés sur la carte de Red Dead Redemption 2.

  python3 scripts/carte/comtes.py <dossier des tuiles>      (pip install pillow numpy scikit-image scipy opencv-python-headless)

Les frontières sont les gros traits « tiret, points » de la carte : on donne des points de passage à peu près justes
et le tracé suit le trait noir. Le reste (rivières, lacs, côtes) vient de la couleur de l'eau.
Écrit src/lib/carte-zones.json, en positions de 0 à 1 dans l'image coupée par tuiles.py (même CADRE).
"""
import json, os, sys
import cv2
import numpy as np
from scipy import ndimage as ndi
from skimage.graph import route_through_array
from skimage.segmentation import watershed
from tuiles import CADRE, assemble

SORTIE = os.path.join(os.path.dirname(__file__), '../../src/lib/carte-zones.json')
COTE = 8192  # niveau 5

# Points de passage, relevés sur quatre extraits de la carte : (échelle, x, y) de l'extrait
NW, NE, SW, NA = (1.25, 2700, 400), (1.3, 4900, 900), (1.25, 2700, 2400), (1.6, 150, 3750)
FRONTIERES = [
    # Nord d'Ambarino, d'ouest en est
    [(NW, [(493,1287),(500,1235),(545,1177),(590,1165),(598,1085),(645,1050),(660,990),(600,955),(530,930),(492,895),(525,835),(543,810),(530,730),(540,660),(540,590),(575,567),(620,580),(650,625),(690,610),(727,550),(695,510),(560,505),(565,470),(610,440),(640,360),(655,305),(770,296),(820,308),(820,290),(790,240),(805,165),(850,165),(890,198),(960,205),(1000,235),(1030,330),(1030,380),(995,450),(990,500),(1010,460),(1055,400),(1055,310),(1090,278),(1130,305),(1145,390),(1200,385),(1250,325),(1285,310),(1310,328),(1375,297),(1410,320),(1415,370),(1450,400),(1435,465),(1310,525),(1205,537),(1150,530),(1140,570),(1080,590),(1135,607),(1170,652),(1215,645),(1285,592),(1370,583),(1450,588),(1505,565),(1605,568),(1660,543),(1740,535),(1900,505),(1990,497)]),
     (NE, [(270,108),(350,123),(410,162),(470,165),(500,180),(620,152),(700,180),(790,198),(850,240),(900,290),(925,332),(985,345)])],
    # Nord et est de New Hanover
    [(NE, [(985,345),(1010,310),(1050,312),(1085,285),(1122,228),(1097,200),(1115,145),(1160,140),(1200,126),(1235,150),(1228,190),(1280,165),(1340,158),(1400,190),(1412,235),(1455,245),(1492,290),(1410,333),(1450,345),(1475,390),(1510,430),(1545,460),(1545,575),(1585,590),(1590,650),(1660,665),(1705,655),(1730,630),(1760,660),(1840,670),(1895,655)])],
    # Ambarino / New Hanover
    [(NE, [(985,345),(995,430),(970,490),(968,600),(950,700),(960,780),(935,860),(890,908),(820,895),(720,940),(640,955),(560,945),(480,905),(400,885),(335,880),(325,800),(340,700),(315,610),(300,530),(250,485),(190,473)])],
    # New Hanover / Lemoyne, de part et d'autre de la Kamassa
    [(NE, [(170,1740),(210,1675),(290,1620),(310,1560),(390,1505),(480,1450),(540,1390),(590,1347),(680,1353),(740,1345),(800,1380),(850,1440),(862,1490),(922,1552)])],
    [(NE, [(1115,1505),(1180,1470),(1270,1380),(1340,1340)])],
    # Ambarino / West Elizabeth
    [(NW, [(493,1287),(600,1315),(700,1350),(800,1383),(890,1405),(960,1450),(1030,1535),(1135,1592)])],
    # Ouest de West Elizabeth
    [(NW, [(493,1287),(370,1307),(355,1220),(310,1185),(240,1162),(197,1190),(195,1250),(145,1268),(147,1330),(185,1390),(190,1440),(262,1465),(240,1500),(258,1530),(240,1590),(185,1625),(188,1690),(150,1703),(120,1690)]),
     (SW, [(120,125),(150,145),(118,205),(90,235),(85,320),(52,345),(52,420),(40,480),(80,550),(120,620),(160,687),(215,670),(250,580),(270,550),(325,555),(345,575),(410,565),(437,600),(445,645),(365,690),(370,730),(350,765),(358,825),(330,860),(372,895),(345,885),(310,875),(270,895),(235,965),(205,965),(200,1000),(160,1030),(190,1080),(300,1078),(310,1115),(350,1180),(385,1240),(413,1315),(440,1328)])],
    # Nord et ouest de New Austin
    [(SW, [(413,1315),(370,1370),(335,1388),(270,1340),(180,1320)]),
     (NA, [(1594,152),(1390,88),(1350,95),(1320,110),(1290,103),(1255,130),(1250,150),(1190,145),(1165,145),(1110,180),(1085,190),(1085,235),(1025,275),(980,310),(960,285),(925,278),(895,292),(830,255),(770,205),(735,203),(700,220),(690,290),(630,315),(610,345),(520,338),(500,375),(500,410),(470,465),(430,490),(425,530),(318,640),(318,765),(270,765),(220,780),(187,800),(145,745),(95,735),(60,732),(38,760),(45,800),(100,860),(160,915),(205,985),(228,1000)])],
]
# La Dakota, étroite et coupée de ponts entre Ambarino et New Hanover : le tracé suit le milieu de l'eau
RIVIERES = [
    [(NW, [(1135,1592),(1240,1555),(1290,1480),(1275,1430),(1330,1380),(1395,1355),(1410,1300),(1490,1250),(1540,1225),(1520,1150),(1525,1110),(1600,1095),(1630,1060),(1640,1025),(1700,1030),(1760,1050),(1820,1040),(1870,980),(1935,935),(1952,890)])],
]
# Là où la rivière qui sert de frontière est coupée par un nom ou un pont : traits droits, en pixels du niveau 5
RACCORDS = [
    [(4112, 2390), (4100, 2412), (4080, 2442), (4060, 2470)],  # Cumberland Falls
    [(5154, 1515), (5142, 1514), (5140, 1512)],  # Bacchus Bridge
]
# Un point sûr (ou plusieurs) à l'intérieur de chaque comté
GRAINES = {
    'Ambarino': [(NW, 1300, 900), (NE, 600, 400)],
    'New Hanover': [(NE, 600, 1250), (NE, 1250, 850), (NW, 1500, 1450), (NW, 1850, 1060)],
    'Lemoyne': [(NE, 500, 1650), (NE, 1250, 1540), (NE, 1540, 1720)],
    'West Elizabeth': [(NW, 900, 1570), (SW, 700, 600), (SW, 900, 900)],
    'New Austin': [(NA, 1000, 500), (SW, 500, 1550), (SW, 860, 1520)],
}


def place(vue, x, y):
    k, x0, y0 = vue
    return round(x * k + x0), round(y * k + y0)


def main():
    im = assemble(sys.argv[1], 5)
    rgb = np.asarray(im).astype(np.int16)
    clair = rgb.sum(2) / 3
    eau = (rgb[..., 0] - rgb[..., 2] < 32) & (clair > 95) & (clair < 200)
    eau = ndi.binary_opening(eau, np.ones((3, 3)))
    eau = ndi.binary_closing(eau, np.ones((9, 9)))  # les ponts et les noms posés sur l'eau

    # Frontières : le chemin le plus sombre (ou le plus au milieu de l'eau) entre deux points de passage
    trait = np.zeros((COTE, COTE), np.uint8)
    sombre = cv2.GaussianBlur((clair < 100).astype(np.float32), (0, 0), 3)
    milieu = np.minimum(cv2.distanceTransform(eau.astype(np.uint8), cv2.DIST_L2, 3) / 12, 1)
    for lignes, guide in ((FRONTIERES, sombre), (RIVIERES, milieu)):
        for ligne in lignes:
            pts = [place(v, x, y) for v, l in ligne for x, y in l]
            for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
                x0, y0 = max(0, min(xa, xb) - 40), max(0, min(ya, yb) - 40)
                x1, y1 = max(xa, xb) + 40, max(ya, yb) + 40
                cout = 1 / (0.04 + guide[y0:y1, x0:x1])
                chemin, _ = route_through_array(cout, (ya - y0, xa - x0), (yb - y0, xb - x0), geometric=True)
                for y, x in chemin:
                    trait[y0 + y, x0 + x] = 1
    for r in RACCORDS:
        cv2.polylines(trait, [np.array(r, np.int32)], False, 1)
    trait = cv2.dilate(trait, np.ones((5, 5), np.uint8))

    # Chaque comté s'étend sur la terre, puis sur l'eau (rencontre au milieu des rivières), puis jusqu'au trait
    relief = np.zeros((COTE, COTE), np.uint8)
    relief[eau] = 1
    relief[trait > 0] = 2
    graines = np.zeros((COTE, COTE), np.int32)
    graines[:4] = graines[:, :4] = graines[:, -4:] = graines[-1700:] = 9  # hors de la carte
    for n, points in enumerate(GRAINES.values(), 1):
        for v, x, y in points:
            px, py = place(v, x, y)
            graines[py - 3:py + 4, px - 3:px + 4] = n
    zones = watershed(relief, graines)

    # Les grands plans d'eau (Flat Iron Lake, Lannahechee) ne sont à personne
    disque = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (81, 81))
    large = cv2.morphologyEx(eau.astype(np.uint8), cv2.MORPH_OPEN, disque)
    large = (cv2.dilate(large, np.ones((41, 41), np.uint8)) > 0) & eau
    large[:, :4150] = False
    large[:1400] = False
    x0, y0, x1, y1 = (c * COTE for c in CADRE)

    sortie = {}
    for n, nom in enumerate(GRAINES, 1):
        m = ((zones == n) & ~large).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        tous, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        tous = sorted((c for c in tous if cv2.contourArea(c) > 4000), key=cv2.contourArea, reverse=True)[:6]
        anneaux = [cv2.approxPolyDP(c, 2.5, True)[:, 0] for c in tous]
        sortie[nom] = [[[round((x - x0) / (x1 - x0), 5), round((y - y0) / (y1 - y0), 5)] for x, y in a.tolist()] for a in anneaux]
        print(nom, [len(a) for a in anneaux])
    with open(SORTIE, 'w') as f:
        json.dump(sortie, f, separators=(',', ':'))
    print(round(os.path.getsize(SORTIE) / 1000), 'Ko')


main()
