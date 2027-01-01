"""Textures du style « menus de Red Dead 2 » : python3 scripts/style/textures.py
Écrit dans public/ui/ : pause-rouge.webp (pan rouge déchiré), pause-rouge-haut.webp (le même sur téléphone),
panneau.webp (carte gris ardoise), rayures.webp (fond noir usé). Demande numpy, scipy et Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d

UI = Path(__file__).resolve().parents[2] / 'public' / 'ui'
rng = np.random.default_rng(1899)


def bruit(h, w, s):
    n = gaussian_filter(rng.standard_normal((h, w)), s, mode='wrap')
    return n / np.abs(n).max()


def dechirure(n, force):
    """Un bord irrégulier : grandes vagues, petites entailles, grain."""
    r = lambda s: gaussian_filter1d(rng.standard_normal(n), s, mode='nearest')
    u = lambda a: a / np.abs(a).max()
    return force * (.6 * u(r(60)) + .35 * u(r(9)) + .18 * u(r(1.2)))


def sauve(nom, rgb, alpha, q=82):
    a = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 255)]).astype('uint8')
    Image.fromarray(a, 'RGBA').save(UI / nom, quality=q, method=6)


def rouge(h, w):
    t = bruit(h, w, (70, 50)) * 13 + bruit(h, w, (1.2, 26)) * 11 + bruit(h, w, .7) * 9
    base = np.array([203, 10, 8], float)
    return base + t[..., None] * np.array([1, .35, .3])


def pan_vertical(h=1300, w=760):
    x = np.arange(w)[None, :]
    bord = (np.linspace(w * .74, w * .955, h) + dechirure(h, 17))[:, None]
    rgb = rouge(h, w)
    d = bord - x  # distance au bord : liseré sombre puis fibre claire du papier
    rgb *= (1 - .33 * np.exp(-np.clip(d, 0, None) / 9))[..., None]
    sauve('pause-rouge.webp', rgb, np.clip(d, 0, 1) * 255)


def pan_haut(h=70, w=1200):
    y = np.arange(h)[:, None]
    bord = (np.linspace(46, 16, w) + dechirure(w, 11))[None, :]
    d = y - bord
    rgb = rouge(h, w) * (1 - .33 * np.exp(-np.clip(d, 0, None) / 7))[..., None]
    sauve('pause-rouge-haut.webp', rgb, np.clip(d, 0, 1) * 255)


def panneau(n=720):
    t = bruit(n, n, (60, 90)) * 7 + bruit(n, n, (.8, 30)) * 6 + bruit(n, n, .6) * 4
    rgb = np.array([33, 30, 28], float) + t[..., None]
    i = np.arange(n)
    d = np.full((n, n), 1e9)
    for k in range(4):
        b = (5 + dechirure(n, 3.2))
        e = np.minimum(i[:, None] - b[None, :], 1e9)
        d = np.minimum(d, np.rot90(e, k))
    rgb *= (1 - .45 * np.exp(-np.clip(d, 0, None) / 10))[..., None]
    sauve('panneau.webp', rgb, np.clip(d, 0, 1) * 235, 86)


def rayures(n=900):
    t = np.clip(bruit(n, n, (90, 90)), 0, 1) * 14 + np.clip(bruit(n, n, (.7, 46)) - .35, 0, 1) * 60
    t += np.clip(bruit(n, n, .8) - .55, 0, 1) * 70
    sauve('rayures.webp', np.full((n, n, 3), 226.), t, 70)


pan_vertical(); pan_haut(); panneau(); rayures()
