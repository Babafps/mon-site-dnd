"""Dessine les cadres (IMG/cadres/*.svg) : fiche-<nom> se répète le long des bords, portrait-<nom> est un anneau."""
import os
from math import cos, sin, pi
SORTIE = os.path.join(os.path.dirname(__file__), '..', 'IMG', 'cadres')

# Runes tracées au trait, dans un carré de 10 × 14
RUNES = ['M2 14V0M2 1L9 4M2 6L9 9', 'M2 14V0L8 14V4', 'M5 14V0M1 5L9 9', 'M2 14V0L8 4L2 7L9 14', 'M8 1L2 7L8 13',
         'M5 14V0M5 5L0 0M5 5L10 0', 'M2 14V0M8 14V0M2 4L8 9', 'M7 0L2 5L8 9L3 14', 'M5 14V0L9 5M5 0L1 5', 'M2 14V0L9 4L2 8']
p = lambda d, s='', **k: f'<path d="{d}" ' + ' '.join(f'{a.replace("_", "-")}="{v}"' for a, v in k.items()) + f' {s}/>'
def feuille(x, y, a, t=1):
    return (f'<g transform="translate({x:.1f} {y:.1f}) rotate({a:.0f}) scale({t})">' + p('M0 0C3 -6 10 -6 14 0C10 5 3 5 0 0Z', fill='#4f7f4c', stroke='#20351f', stroke_width=1.3)
            + p('M1 0L11 -.4', stroke='#20351f', stroke_width=.8) + '</g>')

# Chaque cadre : le bord du haut (60 × 30) et le coin haut gauche (30 × 30). Le reste tourne.
def laiton(k):
    return (f'<rect y="5" width="60" height="21" fill="#94712b"/><path d="M0 6.5H60" stroke="#e8cc7c" stroke-width="2"/><path d="M0 25H60M0 5H60" stroke="#3b2a0d" stroke-width="1.4"/><path d="M0 20.5H60" stroke="#6b4f1a" stroke-width="1.5"/>'
            '<circle cx="30" cy="14" r="3.6" fill="#c9a24a" stroke="#3b2a0d"/><circle cx="29" cy="13" r="1.1" fill="#f6e3a6"/>',
            '<path d="M2 30V9C2 5 5 2 9 2H30V26H29C27 26 26 27 26 29V30Z" fill="#a9843a" stroke="#3b2a0d" stroke-width="1.4"/><path d="M5 30V11C5 7 7 5 11 5H30" stroke="#f0d88e" stroke-width="1.5"/><path d="M12 24C10 15 15 10 24 12C18 13 13 18 12 24Z" fill="#7b5b20" stroke="#3b2a0d" stroke-width=".9"/>')
def oxblood(k):
    return ('<rect y="4" width="60" height="22" fill="#571b1c"/><path d="M0 4.6H60M0 25.4H60" stroke="#240a0a" stroke-width="1.5"/><path d="M0 7.4H60" stroke="#84393a" stroke-width="1"/>'
            '<path d="M3 11.5L10 10.8M18 11.4L25 10.9M33 11.5L40 10.8M48 11.4L55 10.9M3 20.4L10 20.8M18 20.3L25 20.8M33 20.4L40 20.8M48 20.3L55 20.8" stroke="#d3ab5c" stroke-width="1.7"/>',
            '<path d="M4 30V8C4 5.5 5.5 4 8 4H30V26H26V30Z" fill="#6b2424" stroke="#240a0a" stroke-width="1.5"/><path d="M16 7L25 16L16 25L7 16Z" fill="#c49b45" stroke="#3b2a0d" stroke-width="1.2"/><path d="M16 11L21 16L16 21L11 16Z" fill="#8c2f2f" stroke="#3b2a0d" stroke-width=".8"/>')
def runes(k):
    a = [p(RUNES[(k * 2 + j) % 10], f'transform="translate({10 + j * 30} 8)"', stroke='#d6ad55', stroke_width=1.9) for j in (0, 1)]
    return ('<rect y="3" width="60" height="24" fill="#26201c"/><path d="M0 4H60M0 26H60" stroke="#c49b45" stroke-width="1.5"/>' + ''.join(a),
            '<path d="M3 30V3H30V27H27V30Z" fill="#26201c"/><path d="M4 30V4H30M27 30V27H30" stroke="#c49b45" stroke-width="1.5"/><circle cx="15.5" cy="15.5" r="7.5" stroke="#d6ad55" stroke-width="1.6"/><path d="M15.5 10V21M11 13L20 18" stroke="#d6ad55" stroke-width="1.6"/>')
def feuilles(k):
    return (p('M0 16C10 8 20 8 30 16S50 24 60 16', stroke='#20351f', stroke_width=4.4) + p('M0 16C10 8 20 8 30 16S50 24 60 16', stroke='#6a5a35', stroke_width=2.2)
            + feuille(10, 11, -38, .85) + feuille(22, 12, 48, .8) + feuille(40, 20, -30, .85) + feuille(50, 20, 40, .7),
            p('M30 16C20 9 9 9 16 30', stroke='#20351f', stroke_width=4.4) + p('M30 16C20 9 9 9 16 30', stroke='#6a5a35', stroke_width=2.2)
            + feuille(15, 14, -135, .95) + feuille(19, 11, -70, .8) + feuille(13, 19, 165, .8) + feuille(17, 16, 40, .8))
STYLES = dict(laiton=laiton, oxblood=oxblood, runes=runes, feuilles=feuilles)
TETE = '<svg xmlns="http://www.w3.org/2000/svg" width="{0}" height="{0}" viewBox="0 0 {0} {0}" fill="none" stroke-linecap="round" stroke-linejoin="round">'

def fiche(nom):
    s = TETE.format(120)
    for k in range(4):
        bord, coin = STYLES[nom](k)
        # clip : rien ne déborde sur la case voisine, sinon la répétition montrerait un raccord
        s += f'<g transform="rotate({k * 90} 60 60)"><svg x="30" y="0" width="60" height="30">{bord}</svg><svg width="30" height="30">{coin}</svg></g>'
    return s + '</svg>'
def portrait(nom):
    s = TETE.format(120); c = lambda r, **k: f'<circle cx="60" cy="60" r="{r}" ' + ' '.join(f'{a.replace("_", "-")}="{v}"' for a, v in k.items()) + '/>'
    tour = lambda n, f, dep=0: ''.join(f'<g transform="rotate({360 * i / n + dep:.1f} 60 60)">{f(i)}</g>' for i in range(n))
    if nom == 'laiton':
        s += c(53, stroke='#3b2a0d', stroke_width=11) + c(53, stroke='#a9843a', stroke_width=8.6) + c(55.6, stroke='#f0d88e', stroke_width=1.4) + c(50.2, stroke='#6b4f1a', stroke_width=1.2)
        s += tour(8, lambda i: '<circle cx="60" cy="7" r="3.2" fill="#d2ab52" stroke="#3b2a0d"/><circle cx="59" cy="6" r="1" fill="#fbeebf"/>')
    if nom == 'oxblood':
        s += c(53, stroke='#240a0a', stroke_width=11) + c(53, stroke='#64201f', stroke_width=8.6) + c(53, stroke='#d3ab5c', stroke_width=1.7, stroke_dasharray='6 5.1')
        s += tour(4, lambda i: '<path d="M60 0L67 7L60 14L53 7Z" fill="#c49b45" stroke="#3b2a0d" stroke-width="1.2"/><path d="M60 3.6L63.4 7L60 10.4L56.6 7Z" fill="#8c2f2f"/>')
    if nom == 'runes':
        s += c(53, stroke='#26201c', stroke_width=13) + c(59, stroke='#c49b45', stroke_width=1.3) + c(47.5, stroke='#c49b45', stroke_width=1.3)
        s += tour(16, lambda i: p(RUNES[i % 10], 'transform="translate(57 2.4) scale(.6)"', stroke='#d6ad55', stroke_width=2.5))
    if nom == 'feuilles':
        s += c(52, stroke='#20351f', stroke_width=4.6) + c(52, stroke='#6a5a35', stroke_width=2.4)
        s += tour(18, lambda i: feuille(60, 8, -28 if i % 2 else 30, .72 if i % 3 else .88))
    return s + '</svg>'

os.makedirs(SORTIE, exist_ok=True)
for nom in STYLES:
    for quoi, f in (('fiche', fiche), ('portrait', portrait)):
        with open(os.path.join(SORTIE, f'{quoi}-{nom}.svg'), 'w', encoding='utf-8', newline='\n') as x: x.write(f(nom))
