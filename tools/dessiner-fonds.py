"""Dessine les fonds du site (IMG/fonds/*.webp). À relancer seulement pour les changer :
    python tools/dessiner-fonds.py [nom…]
Chaque image se répète sans raccord visible : tout est calculé sur un carré qui boucle."""
import sys, os
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image, ImageDraw

N = 1024
SORTIE = os.path.join(os.path.dirname(__file__), '..', 'IMG', 'fonds')
Y, X = np.mgrid[0:N, 0:N].astype(float)
flou = lambda a, s: gaussian_filter(a, s, mode='wrap')

def norme(a): return (a - a.min()) / (a.max() - a.min())
def bruit(graine, pente=2.0, fx=1.0, fy=1.0, mini=1):
    """Bruit naturel qui boucle. fx / fy étirent les taches (bois, fibres)."""
    r = np.random.default_rng(graine)
    f = np.fft.fftfreq(N) * N
    d = np.hypot(f[None, :] * fx, f[:, None] * fy)
    amp = np.where(d >= mini, np.maximum(d, 1) ** (-pente), 0)
    a = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * amp))
    return a / a.std()
def deformer(a, dx, dy): return map_coordinates(a, [Y + dy, X + dx], order=1, mode='grid-wrap')
def cellules(graine, nombre, dx=0, dy=0, regulier=False):
    r = np.random.default_rng(graine)
    if regulier:
        k = int(round(nombre ** .5)); g = np.arange(k) * N / k
        gx, gy = np.meshgrid(g, g); pas = N / k
        p = np.c_[(gx + (np.arange(k) % 2)[:, None] * pas / 2).ravel(), gy.ravel()] + r.uniform(-.27, .27, (k * k, 2)) * pas
    else: p = r.uniform(0, N, (nombre, 2))
    q = np.c_[((X + dx) % N).ravel(), ((Y + dy) % N).ravel()]
    d, i = cKDTree(p % N, boxsize=N).query(q, k=2)
    # Vraie distance au bord de la cellule : le joint garde partout la même largeur.
    e = p[i[:, 1]] - p[i[:, 0]]; e = (e + N / 2) % N - N / 2
    bord = (d[:, 1] ** 2 - d[:, 0] ** 2) / (2 * np.hypot(e[:, 0], e[:, 1]) + 1e-6)
    return bord.reshape(N, N), i[:, 0].reshape(N, N)
def lumiere(h, force):
    """Éclaire un relief depuis le haut à gauche."""
    gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    return np.clip(1 - (gx + gy) * force, .35, 1.75)
def teinter(t, *couleurs):
    c = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in couleurs], float)
    t = np.clip(t, 0, 1) * (len(c) - 1)
    return np.stack([np.interp(t, range(len(c)), c[:, k]) for k in range(3)], -1)
def garder(nom, img, qualite=72):
    chemin = os.path.join(SORTIE, nom + '.webp')
    Image.fromarray(np.clip(img, 0, 255).astype('uint8')).save(chemin, quality=qualite, method=6)
    print(nom, os.path.getsize(chemin) // 1024, 'Ko', 'clarté', int(img.mean()))

def cuir():
    dx, dy = bruit(1, 1.6) * 5, bruit(2, 1.6) * 5
    bord, _ = cellules(3, 9000, dx, dy)
    grain = flou(np.clip(bord / 3, 0, 1), .8)
    plis = -np.exp(-np.abs(bruit(5, 1.9, 1, 1, 3)) * 16) * flou(np.clip(bruit(6, 2.2), 0, 1), 8)
    l = lumiere(grain * 1.3 + plis * .9 + bruit(4, .6) * .03, .28)
    garder('cuir', teinter(.5 + bruit(7, 2.1) * .11, '#241a13', '#35271d', '#46331f') * l[..., None])

def velin():
    fibres = bruit(11, 1.3, 1, 7) * .5 + bruit(12, 1.3, 7, 1) * .3
    t = .62 + bruit(13, 2.0) * .13 + fibres * .045
    img = teinter(t, '#c9ad78', '#dfc99b', '#eedfba', '#f6ecd0')
    tache = np.abs(bruit(14, 2.6) - 1.15)
    img *= (1 - .10 * np.exp(-tache * 22) - .05 * (bruit(14, 2.6) > 1.15))[..., None]
    garder('velin', img * lumiere(bruit(15, 1.1), .025)[..., None])

def bois():
    planches = 6; h = N / planches
    n = (Y // h).astype(int); r = np.random.default_rng(21)
    dec = r.uniform(0, N, planches)[n]; ton = r.uniform(-.13, .13, planches)[n]
    xx, yy = (X + dec) % N, Y
    onde = map_coordinates(bruit(22, 2.2, 5, 1.2), [(yy + n * 211) % N, xx], order=1, mode='grid-wrap')
    fil = map_coordinates(bruit(23, .9, 26, 1), [(yy + n * 97) % N, xx], order=1, mode='grid-wrap')
    veines = np.sin((yy / 7) + onde * 6.5)
    t = .47 + ton + veines * .10 + fil * .11 + bruit(24, 2) * .05
    bord = np.minimum(Y % h, h - Y % h)
    bout = np.abs((X - r.uniform(0, N, planches)[n] + N / 2) % N - N / 2)
    joint = np.minimum(bord + bruit(25, 1.4) * .5, bout + bruit(26, 1.4) * .5)
    img = teinter(t, '#1d120b', '#38230f', '#573818', '#6f4a22') * lumiere(fil * .5 + veines * .3, .10)[..., None]
    img *= (.12 + .88 * np.clip((joint - .8) / 3.2, 0, 1))[..., None]
    for k in range(planches):                      # deux clous au bout de chaque planche
        x0 = np.unique(bout[int(k * h) + 5].argmin())[0]
        for sx in (-17, 17):
            for sy in (.26, .74):
                d = np.hypot((X - x0 - sx + N / 2) % N - N / 2, Y - (k + sy) * h)
                img *= (1 - .78 * np.clip(6 - d, 0, 1))[..., None]
                img += (np.clip(5 - d, 0, 1) * 26 * (1 - np.clip(d / 6, 0, 1)))[..., None]
    garder('bois', img, 68)

def pierre():
    dx, dy = bruit(31, 1.8) * 13, bruit(32, 1.8) * 13
    bord, i = cellules(33, 36, dx, dy, True)
    bord = bord * 1.6
    bombe = 1 - np.exp(-bord / 9)
    usure = bruit(34, 1.35)
    l = lumiere(flou(bombe, 1) * 3.2 + usure * .28, .30)
    ton = np.random.default_rng(35).uniform(-.18, .18, 40)[i]
    t = .5 + ton + usure * .06 + bruit(36, 2) * .06
    img = teinter(t, '#2f2c29', '#4a4540', '#625b53', '#777066') * l[..., None]
    joint = np.clip((bord - 3.5) / 5, 0, 1)[..., None]
    mousse = np.clip(flou(bruit(37, 2.1), 2) - .55, 0, 1)[..., None] * np.exp(-bord / 26)[..., None]
    img = img * joint + np.array([22, 19, 17]) * (1 - joint)
    garder('pierre', img * (1 - mousse * .7) + np.array([58, 66, 38]) * mousse * .7, 68)

def braise():
    dx, dy = bruit(41, 1.7) * 11, bruit(42, 1.7) * 11
    bord, i = cellules(43, 100, dx, dy, True)
    bord = bord * 1.6
    l = lumiere(flou(1 - np.exp(-bord / 12), 1) * 3 + bruit(44, 1.2) * .3, .26)
    img = teinter(.5 + bruit(45, 1.7) * .16, '#120d0b', '#211815', '#33251f') * l[..., None]
    chaud = np.clip(flou(bruit(46, 1.9), 6) * .38 + .42, 0, 1)
    coeur = np.exp(-(bord / 3.0) ** 1.5) * chaud; halo = np.exp(-bord / 17) * chaud ** 1.6
    img += halo[..., None] * np.array([84, 22, 4]) + coeur[..., None] * np.array([150, 62, 14])
    garder('braise', img)

def encre():
    """Papier marbré, comme les gardes des vieux livres."""
    ax, ay = bruit(51, 2.5) * 95, bruit(52, 2.5) * 95
    v = deformer(bruit(54, 2.3) * 2.6 + np.sin(Y / N * 4 * np.pi) * 1.5, ax, ay) + 20
    bande = v % 1; n = np.floor(v).astype(int) % 7
    pal = np.array([[24, 27, 38], [32, 37, 52], [22, 24, 33], [58, 32, 36], [27, 31, 44], [39, 46, 60], [21, 23, 31]], float)
    img = pal[n]
    filet = np.exp(-(np.minimum(bande, 1 - bande) / .05) ** 2)[..., None] * np.where(np.isin(n, (0, 3)), .8, .22)[..., None]
    img = img * (1 - filet) + np.array([150, 118, 58]) * filet
    garder('encre', img * lumiere(bruit(53, 1.0), .03)[..., None], 74)

def dessin(traits, epais=1):
    """Trace des lignes en grand puis réduit : un trait doux. Les traits qui sortent reviennent de l'autre côté."""
    k = 3; im = Image.new('L', (N * k, N * k)); d = ImageDraw.Draw(im)
    for pts, w in traits:
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                q = [((x + ox) * k, (y + oy) * k) for x, y in pts]
                if max(p[0] for p in q) < 0 or min(p[0] for p in q) > N * k or max(p[1] for p in q) < 0 or min(p[1] for p in q) > N * k: continue
                if len(q) == 1: d.ellipse([q[0][0] - w * k, q[0][1] - w * k, q[0][0] + w * k, q[0][1] + w * k], fill=255)
                else: d.line(q, fill=255, width=max(1, int(w * k * epais)), joint='curve')
    return np.asarray(im.resize((N, N), Image.LANCZOS), float) / 255

def nuit():
    """Une carte du ciel : étoiles, constellations reliées à la plume."""
    r = np.random.default_rng(61)
    img = teinter(.42 + bruit(62, 2.3) * .17, '#0a0f22', '#131b3a', '#22305c')
    voie = np.exp(-(bruit(63, 2.5) * 1.6) ** 2)
    img += (voie * np.clip(bruit(64, 1.2) * .5 + .6, 0, 2) * 13)[..., None] * np.array([.75, .85, 1.2])
    for _ in range(750):
        x, y, f = r.integers(N), r.integers(N), r.random() ** 3
        img[y, x] += 60 + 150 * f
        if f > .5: img[y, (x + 1) % N] += 70; img[(y + 1) % N, x] += 70
    formes = [[(0, 0), (60, -34), (118, -20), (170, -58), (236, -40), (250, 26), (182, 32), (170, -58)],
              [(0, 0), (48, 60), (30, 128), (92, 170), (150, 132), (128, 62), (48, 60)],
              [(0, 0), (70, 24), (138, -8), (196, 40), (262, 22)],
              [(0, 0), (34, -78), (96, -104), (154, -66), (150, 4), (88, 34), (0, 0)]]
    traits, etoiles = [], []
    for forme, (x, y) in zip(formes, [(120, 210), (640, 130), (90, 640), (600, 760)]):
        pts = [(x + a, y + b) for a, b in forme]
        for p, q in zip(pts, pts[1:]):
            d = np.hypot(q[0] - p[0], q[1] - p[1]); u = ((q[0] - p[0]) / d, (q[1] - p[1]) / d)
            traits.append(([(p[0] + u[0] * 11, p[1] + u[1] * 11), (q[0] - u[0] * 11, q[1] - u[1] * 11)], 1.1))
        for k, (a, b) in enumerate(pts):
            s = 7 if k % 3 == 0 else 4.5
            traits += [([(a - s, b), (a + s, b)], 1.3), ([(a, b - s), (a, b + s)], 1.3), ([(a, b)], 2)]
    g = dessin(traits)
    img += (g * .62 + flou(g, 5) * .5)[..., None] * np.array([196, 168, 104])
    garder('nuit', img, 78)

def foret():
    """Des fougères dessinées à la plume, sur plusieurs plans."""
    r = np.random.default_rng(71)
    img = teinter(.45 + bruit(72, 2.1) * .17, '#0f1a12', '#1a2b1d', '#294129')
    def fougere(x, y, ang, L):
        pts, tr = [(x, y)], []
        courbe = r.uniform(-.035, .035); n = 24
        for k in range(n):
            ang += courbe; x += np.cos(ang) * L / n; y += np.sin(ang) * L / n; pts.append((x, y))
            if k < 2: continue
            l = L * .30 * np.sin(np.pi * (1 - k / n) ** .75) + 2
            for s in (-1, 1):
                a2 = ang + s * 1.05
                p1 = (x + np.cos(a2) * l * .55, y + np.sin(a2) * l * .55); a3 = a2 - s * .35
                p2 = (p1[0] + np.cos(a3) * l * .45, p1[1] + np.sin(a3) * l * .45)
                tr += [([(x, y), p1], 3.4), ([p1, p2], 2)]
        return tr + [(pts, 1.6)]
    for nb, L, coul, force in [(26, 330, (54, 86, 52), .5), (15, 270, (92, 124, 70), .55)]:
        traits = []
        for _ in range(nb): traits += fougere(r.uniform(0, N), r.uniform(0, N), r.uniform(0, 6.28), L * r.uniform(.7, 1.15))
        m = dessin(traits)
        ombre = np.roll(flou(m, 5), (6, 5), (0, 1))
        img *= (1 - ombre * .5)[..., None]
        img = img * (1 - m * force)[..., None] + np.array(coul) * (m * force)[..., None]
    garder('foret', img, 70)

def carte():
    """Une vieille carte : côtes hachurées, courbes de niveau, montagnes."""
    r = np.random.default_rng(81)
    h = bruit(82, 2.7) ; h = flou(h, 3) + .15
    papier = teinter(.55 + bruit(83, 2) * .13 + bruit(84, 1.1, 1, 5) * .04, '#b8985f', '#cfb27c', '#e0c999')
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    g = np.hypot(gx, gy) + 1e-4
    ligne = lambda v, w: np.clip(w + .5 - np.abs(h - v) / g, 0, 1)
    encre = ligne(0, 1.5) * .8
    for k in range(1, 5): encre = np.maximum(encre, np.clip(1.1 - np.abs(np.abs(h) / g * (h < 0) - k * 7), 0, 1) * (h < 0) * (.62 - k * .11))
    img = papier * np.where(h < 0, .86, 1)[..., None]
    traits = []; faits = []; bois = bruit(85, 2.2)
    for _ in range(4000):
        x, y = r.uniform(0, N, 2)
        if h[int(y), int(x)] < .75 or any(np.hypot((x - a + N / 2) % N - N / 2, (y - b + N / 2) % N - N / 2) < 40 for a, b in faits): continue
        faits.append((x, y)); s = r.uniform(13, 20)
        traits.append(([(x - s, y + s * .7), (x - s * .45, y - s * .05), (x, y - s), (x + s * .4, y - s * .2), (x + s, y + s * .7)], 1.5))
        for q in (.25, .5, .75): traits.append(([(x + s * q * .75, y - s + s * q * 1.6), (x + s * q * .35, y - s + s * q * 1.6 + s * .5)], .9))
    for _ in range(9000):                          # forêts : petits arbres ronds dans les plaines
        x, y = r.uniform(0, N, 2)
        if not .12 < h[int(y), int(x)] < .6 or bois[int(y), int(x)] < .55 or any(np.hypot(x - a, y - b) < 15 for a, b in faits): continue
        faits.append((x, y)); a = np.linspace(-3.6, .5, 9)
        traits += [([(x + np.cos(q) * 5, y + np.sin(q) * 5) for q in a], 1.2), ([(x, y + 4), (x, y + 9)], 1.2)]
    # une rose des vents au plus profond de la mer
    k = flou(h, 60).argmin(); cy, cx = divmod(int(k), N)
    for q in range(16):
        a = q * np.pi / 8; L = 78 if q % 4 == 0 else 52 if q % 2 == 0 else 34
        g1 = (cx + np.cos(a - np.pi / 8) * 14, cy + np.sin(a - np.pi / 8) * 14); g2 = (cx + np.cos(a + np.pi / 8) * 14, cy + np.sin(a + np.pi / 8) * 14)
        bout = (cx + np.cos(a) * L, cy + np.sin(a) * L)
        traits += [([g1, bout, g2], 1.1), ([(cx, cy), bout], 1.4)] if q % 2 == 0 else [([(cx + np.cos(a) * 20, cy + np.sin(a) * 20), bout], .9)]
    cercle = np.linspace(0, 2 * np.pi, 60)
    for R in (40, 44): traits.append(([(cx + np.cos(q) * R, cy + np.sin(q) * R) for q in cercle], .9))
    encre = np.maximum(encre, dessin(traits) * .66)
    garder('carte', img * (1 - encre * .8)[..., None] + np.array([72, 44, 24]) * (encre * .8)[..., None], 74)

TOUS = dict(cuir=cuir, velin=velin, bois=bois, pierre=pierre, braise=braise, encre=encre, nuit=nuit, foret=foret, carte=carte)
if __name__ == '__main__':
    os.makedirs(SORTIE, exist_ok=True)
    for nom in sys.argv[1:] or TOUS: TOUS[nom]()
