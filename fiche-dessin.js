// =====================================================
// fiche-dessin.js — le dessin de la fiche à imprimer
//
// Tout est tracé en millimètres, sans image : deux pages A4, puis des feuilles en plus
// (sorts, capacités, équipement, histoire, carnet). print-sheet.js rassemble les données
// du personnage et appelle :
//   FicheDessin.dessiner({ doc, donnees: { F, C, sorts, capacites, objets, carnet },
//                          edition: '5e' | '5.5e', manuscrit, feuilles: [...], mention })
//     → le nombre de pages, dessinées dans l'élément #pages de `doc` (style-fiche.css).
// F : ce qui s'écrit, C : ce qui se coche, sous les noms de champs utilisés plus bas.
// =====================================================
(function () {
    'use strict';
    let doc = document, manuscrit = true;
    let des = 1;                                   // hasard rejouable : le même trait tremblé à chaque impression
    const alea = () => { des = (des * 16807) % 2147483647; return des / 2147483647 - 0.5; };
    const n = (v) => v.toFixed(2);
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    let svg = [], html = [], F = {}, C = {}, capacites = [], ou = {};   // ou : la page de chaque feuille en plus

    // ---------- Les outils du dessinateur ----------
    const trait = (d, w = 0.3, o = '') => svg.push(`<path d="${d}" fill="none" stroke="#231b14" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`);
    const plein = (d, c = '#231b14') => svg.push(`<path d="${d}" fill="${c}"/>`);
    /** Un segment légèrement courbé, comme tiré à la plume. */
    const seg = (x1, y1, x2, y2, t = 0.35) => {
        const l = Math.hypot(x2 - x1, y2 - y1), a = Math.min(t, l * 0.02 + 0.05), px = (y1 - y2) / (l || 1), py = (x2 - x1) / (l || 1), u = alea() * a * 2, v = alea() * a * 2;
        return `C${n(x1 + (x2 - x1) * .33 + px * u)} ${n(y1 + (y2 - y1) * .33 + py * u)} ${n(x1 + (x2 - x1) * .67 + px * v)} ${n(y1 + (y2 - y1) * .67 + py * v)} ${n(x2)} ${n(y2)}`;
    };
    const ligne = (x1, y1, x2, y2, w = 0.3, o) => trait(`M${n(x1)} ${n(y1)}` + seg(x1, y1, x2, y2), w, o);
    const reglure = (x1, x2, y) => ligne(x1, y, x2, y, 0.16, 'opacity=".5"');
    const poly = (pts, w, o) => trait('M' + n(pts[0][0]) + ' ' + n(pts[0][1]) + pts.slice(1).concat([pts[0]]).map((p, i) => seg(pts[i][0], pts[i][1], p[0], p[1], .15)).join(''), w, o);
    const rond = (x, y, r, w = 0.3) => {           // un cercle dont le trait se recouvre un peu
        const k = r * .55, a = () => alea() * r * .07;
        trait(`M${n(x - r * .25)} ${n(y - r + a())}C${n(x + k)} ${n(y - r * 1.06)} ${n(x + r)} ${n(y - k)} ${n(x + r + a())} ${n(y)}C${n(x + r)} ${n(y + k)} ${n(x + k)} ${n(y + r)} ${n(x)} ${n(y + r + a())}C${n(x - k)} ${n(y + r)} ${n(x - r)} ${n(y + k)} ${n(x - r + a())} ${n(y)}C${n(x - r)} ${n(y - k)} ${n(x - k)} ${n(y - r * .98)} ${n(x + r * .3)} ${n(y - r * .96)}`, w);
    };
    const mot = (x, y, s, t = 3, cls = '', ancre = 'middle') => svg.push(`<text x="${n(x)}" y="${n(y)}" font-size="${t}" text-anchor="${ancre}" class="${cls}">${esc(s)}</text>`);
    // La mesure se fait dans le document de la fiche : c'est lui qui porte ses polices.
    const crayons = new WeakMap();
    const mesureur = () => { if (!crayons.has(doc)) crayons.set(doc, doc.createElement('canvas').getContext('2d')); return crayons.get(doc); };
    const mesure = (() => { return (s, t, p = 'IM Fell English SC') => { const c = mesureur(); c.font = `100px "${p}", Georgia, serif`; return c.measureText(s).width * t / 100; }; })();

    /** Un cadre : trait épais, filet intérieur, coins creusés, ombre hachurée en bas et à droite. */
    function cadre(x, y, w, h, titre, t = 4.3) {
        const r = 2.4, contour = (d, ep) => {
            const a = x + d, b = y + d, c = x + w - d, e = y + h - d, q = r + d * .35;
            const coin = (cx, cy, fx, fy) => `Q${n(cx)} ${n(cy)} ${n(fx)} ${n(fy)}`;
            trait(`M${n(a + q)} ${n(b)}` + seg(a + q, b, c - q, b) + coin(c - q, b + q, c, b + q) + seg(c, b + q, c, e - q) + coin(c - q, e - q, c - q, e)
                + seg(c - q, e, a + q, e) + coin(a + q, e - q, a, e - q) + seg(a, e - q, a, b + q) + coin(a + q, b + q, a + q, b), ep);
        };
        contour(0, .5); contour(1.05, .16);
        let d = '';
        for (let i = x + r + 1; i < x + w - r - 1; i += .75 + alea() * .2) d += `M${n(i)} ${n(y + h - .1)}l.55 -.85`;
        for (let i = y + r + 1; i < y + h - r - 1; i += .75 + alea() * .2) d += `M${n(x + w - .1)} ${n(i)}l-.85 .55`;
        trait(d, .15);
        [[x + .35, y + .35], [x + w - .35, y + .35], [x + .35, y + h - .35], [x + w - .35, y + h - .35]].forEach(([a, b]) => plein(`M${n(a)} ${n(b - .6)}l.6 .6l-.6 .6l-.6 -.6Z`));
        if (titre) enseigne(x + w / 2, y + .5, titre, t, w);
    }
    /** Le titre interrompt le trait du haut, tenu par deux petites volutes. */
    function enseigne(cx, y, titre, t, max = 200) {
        while (mesure(titre, t) + 9 > max && t > 2.6) t -= .1;
        const l = mesure(titre, t) / 2, v = l + 9 < max / 2 ? 4.2 : 1.2;
        svg.push(`<rect x="${n(cx - l - v)}" y="${n(y - 2.4)}" width="${n(2 * (l + v))}" height="4.6" fill="#fff"/>`);
        mot(cx, y + t * .32, titre, t, 'sc');
        if (v > 2) [-1, 1].forEach(s => { const a = cx + s * (l + 1.3);
            trait(`M${n(a + s * 3)} ${n(y - .1)}c${n(-s * 1.2)} -1.7 ${n(-s * 3)} -1 ${n(-s * 2.6)} .3c${n(s * .3)} 1 ${n(s * 1.5)} .7 ${n(s * 1.3)} -.2`, .28); });
    }
    /** Une case : cercle à la plume, noirci d'une tache d'encre quand il est coché. */
    function pastille(x, y, r, k) {
        rond(x, y, r, .28);
        if (C[k]) svg.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r * .68)}" ry="${n(r * .6)}" fill="var(--main)" transform="rotate(-20 ${n(x)} ${n(y)})"/>`);
    }
    /** Ce que le joueur écrit. m : centré ; l : plusieurs lignes (pas en mm). */
    const SUITES = { appearance: 'histoire', backstory: 'histoire', personality: 'histoire', ideals: 'histoire', bonds: 'histoire', flaws: 'histoire', equipment: 'equipement', traits: 'capacites', feats: 'capacites' };
    function champ(k, x, y, w, h, t, m = '', pas = 0) {
        if (F[k] === undefined || F[k] === '') return;
        html.push(`<div class="champ ${m}" data-k="${k}" data-t="${t}" data-suite="${ou[SUITES[k]] || ''}" data-liste="${/^(equipment|traits|feats)$/.test(k) ? 1 : ''}" style="left:${n(x)}mm;top:${n(y)}mm;width:${n(w)}mm;height:${n(h)}mm;font-size:${t}mm${pas ? ';line-height:' + pas + 'mm' : ''}">${esc(F[k])}</div>`);
    }
    function lignes(k, x, y, w, h, pas = 5.6) {
        svg.push(`<g data-regles="${k}">`);
        for (let i = pas; i <= h + .1; i += pas) reglure(x, x + w, y + i);
        svg.push('</g>');
        champ(k, x + .5, y + .5, w - 1, h, 4.9, 'lignes', pas);
    }
    /** Les capacités : le nom, puis un rond par utilisation et le repos qui les rend. */
    function listeCapacites(x, y, w, max) {
        const parCol = Math.max(max, 1), place = parCol * 2, trop = capacites.length > place;
        for (let i = 0; i < place; i++) {
            const c = Math.floor(i / parCol), x0 = x + c * (w + 5), y0 = y + (i % parCol + 1) * 5.6, cap = capacites[i];
            reglure(x0, x0 + w, y0);
            if (!cap) continue;
            if (trop && i === place - 1) { F._reste = `et ${capacites.length - i} autres${ou.capacites ? ', page ' + ou.capacites : ''}`; champ('_reste', x0 + .5, y0 - 5.4, w, 5.6, 4.9); break; }
            F._cap = cap.nom;
            if (!cap.max) { champ('_cap', x0 + .5, y0 - 5.4, w - 1, 5.6, 4.9); continue; }
            const fin = x0 + w; mot(fin, y0 - 1, cap.repos, 2.6, 'pale', 'end');
            const bord = fin - 9.5;                                   // les ronds s'alignent tous sur ce bord
            if (cap.max > 6) { reglure(bord - 14, bord - 7.6, y0 - .7); mot(bord, y0 - 1, 'sur ' + cap.max, 3, '', 'end'); champ('_cap', x0 + .5, y0 - 5.4, w - 25, 5.6, 4.9); continue; }
            for (let j = 0; j < cap.max; j++) { C._use = j < cap.pris; pastille(bord - 1.4 - (cap.max - 1 - j) * 3.4, y0 - 2, 1.3, '_use'); }
            champ('_cap', x0 + .5, y0 - 5.4, w - 11 - cap.max * 3.4, 5.6, 4.9);
        }
    }
    const etiquette = (x1, x2, y, s) => { reglure(x1, x2, y); mot(x1, y + 2.6, s, 2.5, 'pale', 'start'); };

    // ---------- Les petits dessins ----------
    const DESSINS = {                              // tracés dans un carré de 10 sur 10
        str: 'M2 3.2h6v2.8h-6ZM2.6 3.2l.5 -.8h4M4.6 6v3.6h.9V6M3 4.2h2.6M3 5h1.6',                                     // marteau
        dex: 'M1.4 8.6L8.2 1.8M8.8 1.2l-2.6 .7l1.9 1.9ZM1.4 8.6l-.3 -1.7l1.5 -1.5l.3 1.7ZM1.4 8.6l1.7 .3l1.5 -1.5l-1.7 -.3',       // flèche
        con: 'M5 8.9C1.2 6 .8 4 1.3 2.9C2 1.3 4.2 1.3 5 3.2C5.8 1.3 8 1.3 8.7 2.9C9.2 4 8.8 6 5 8.9ZM6.4 3.4c.8 -.7 1.6 .1 1.2 1M6 5.8l1.4 -1.2M5.6 6.8l1.6 -1.4',  // cœur
        int: 'M5 3C3.8 2 2.2 1.9 .9 2.2V7.9C2.3 7.6 3.9 7.8 5 8.7C6.1 7.8 7.7 7.6 9.1 7.9V2.2C7.8 1.9 6.2 2 5 3V8.7M1.9 3.6l2 .4M1.9 4.9l2 .4M6.1 4l2 -.4M6.1 5.3l2 -.4M6.1 6.5l1.4 -.2',  // livre
        wis: 'M.8 5.2C2.6 2.8 7.4 2.8 9.2 5.2C7.4 7.6 2.6 7.6 .8 5.2ZM5 3.6a1.6 1.6 0 1 0 .01 0M2 3l-.7 -.9M4 2.2l-.2 -1M6 2.2l.2 -1M8 3l.7 -.9',   // œil
        cha: 'M1.4 7.6L1 3L3.3 5L5 2L6.7 5L9 3L8.6 7.6ZM1.5 8.6h7M1 2.6v-.1M5 1.5v-.1M9 2.6v-.1M3.4 6.6h.1M5 6.6h.1M6.6 6.6h.1'     // couronne
    };
    const dessin = (k, x, y, t, w = .3) => svg.push(`<path d="${DESSINS[k]}" transform="translate(${n(x)} ${n(y)}) scale(${t / 10})" fill="none" stroke="#231b14" stroke-width="${w * 10 / t}" stroke-linecap="round" stroke-linejoin="round"/>`);

    function crane(x, y, t) {
        svg.push(`<g transform="translate(${n(x - t / 2)} ${n(y - t / 2)}) scale(${t / 10})" stroke="#231b14" stroke-width="${1.8 / t}" stroke-linejoin="round" stroke-linecap="round"><path fill="#fff" d="M5 .6C2.2 .5 .8 2.4 1 4.5C1.1 5.6 1.8 6 1.9 6.9C2.2 7.5 3 7.3 3.1 7.6L3.2 9.2C4.3 9.6 5.8 9.6 6.8 9.2L6.9 7.6C7 7.3 7.9 7.5 8.1 6.9C8.2 6 8.9 5.6 9 4.5C9.2 2.4 7.8 .5 5 .6Z"/><path fill="#231b14" d="M2.4 4.4C2.9 3.7 4 3.9 4.2 4.8C4.2 5.8 2.8 6 2.4 5.4ZM7.6 4.4C7.1 3.7 6 3.9 5.8 4.8C5.8 5.8 7.2 6 7.6 5.4ZM5 5.8L4.5 6.9L5.4 6.8Z"/><path fill="none" d="M4.2 8v1.3M5 8v1.4M5.8 8v1.3M6.4 1.3l-.4 .9l.5 .5l-.3 .7M7.9 2.5l.4 1M7.4 2.1l.3 .6"/></g>`);
    }

    /** L'os et la lame : la signature de la fiche, entre l'en-tête et le reste. */
    function osEtLame(y) {
        const c = 105;
        // la lame, pointe à gauche
        trait(`M9 ${y}L15 ${y - 1.5}L64.5 ${y - 1.7}M9 ${y}L15 ${y + 1.4}L64.5 ${y + 1.7}`, .42);
        trait(`M17 ${y}` + seg(17, y, 58, y, .2) + `M19 ${y + .6}` + seg(19, y + .6, 55, y + .6, .2), .16);
        let h = ''; for (let i = 16; i < 63; i += .8 + alea() * .25) h += `M${n(i)} ${n(y + 1.4)}l.4 ${n(-.55 + alea() * .2)}`; trait(h, .13);
        trait(`M31 ${y - 1.6}l.7 .7l.6 -.7M47 ${y + 1.65}l.5 -.6l.7 .6`, .3);            // deux ébréchures
        svg.push(`<path fill="#fff" stroke="#231b14" stroke-width=".42" stroke-linejoin="round" d="M64.5 ${y - 4.6}C66 ${y - 4.8} 66.8 ${y - 3.8} 66.3 ${y - 2.4}L66.3 ${y + 2.4}C66.8 ${y + 3.8} 66 ${y + 4.8} 64.5 ${y + 4.6}C65 ${y + 3} 64.4 ${y + 1.5} 64.4 ${y}C64.4 ${y - 1.5} 65 ${y - 3} 64.5 ${y - 4.6}Z"/>`);
        trait(`M66.4 ${y - 1}L75 ${y - 1.1}M66.4 ${y + 1}L75 ${y + 1.1}M67.5 ${y - 1}l1 2M69.2 ${y - 1}l1 2M70.9 ${y - 1}l1 2M72.6 ${y - 1}l1 2`, .34);
        rond(76.6, y, 1.7, .42); plein(`M76.6 ${y - .7}l.7 .7l-.7 .7l-.7 -.7Z`);
        // l'os
        trait(`M137 ${y - 1.1}C134.6 ${y - 1.2} 135.6 ${y - 3.5} 133.2 ${y - 3}C131.1 ${y - 2.5} 131.6 ${y - .5} 132.8 ${y}C131.3 ${y + .5} 131.2 ${y + 2.9} 133.4 ${y + 3.1}C135.6 ${y + 3.3} 135 ${y + 1.4} 137 ${y + 1.2}C155 ${y + .7} 178 ${y + .7} 193.5 ${y + 1.2}C196 ${y + 1.4} 195 ${y + 3.6} 198 ${y + 3.3}C201 ${y + 2.8} 201 ${y + .8} 199.2 ${y + .1}C201.2 ${y - .6} 200.6 ${y - 3.3} 198 ${y - 3.2}C195.2 ${y - 3.2} 196 ${y - 1.2} 193.5 ${y - 1.1}C178 ${y - .6} 155 ${y - .6} 137 ${y - 1.1}Z`, .42);
        trait(`M141 ${y - .2}` + seg(141, y - .2, 160, y - .1, .15) + `M172 ${y - .1}l9 .1M165 ${y - .8}l1 .7l-.4 .5l.9 .4M133.4 ${y - 2.1}c-.8 .2 -.9 .8 -.5 1.2M198.6 ${y - 2.2}c.9 .2 1 1 .4 1.4`, .16);
        h = ''; for (let i = 138; i < 194; i += .8 + alea() * .25) h += `M${n(i)} ${n(y + .85)}l.4 ${n(-.5 + alea() * .2)}`; trait(h, .13);
        crane(c, y - .2, 9.5);
        mot(c - 5.8, y + 1.7, 'Bones &', 5.2, 'sc', 'end'); mot(c + 5.8, y + 1.7, 'Blades', 5.2, 'sc', 'start');
    }

    // ---------- Page 1 ----------
    const CARACS = [
        { k: 'str', nom: 'Force', x: 8, y: 82, h: 36.5, s: 1, c: [['Athlétisme', 1]] },
        { k: 'dex', nom: 'Dextérité', x: 8, y: 121.5, h: 46.5, s: 2, c: [['Acrobaties', 2], ['Discrétion', 3], ['Escamotage', 4]] },
        { k: 'con', nom: 'Constitution', x: 8, y: 171, h: 31.5, s: 3, c: [] },
        { k: 'int', nom: 'Intelligence', x: 41, y: 56, h: 56.5, s: 4, c: [['Arcanes', 5], ['Histoire', 6], ['Investigation', 7], ['Nature', 8], ['Religion', 9]] },
        { k: 'wis', nom: 'Sagesse', x: 41, y: 115.5, h: 56.5, s: 5, c: [['Dressage', 10], ['Intuition', 11], ['Médecine', 12], ['Perception', 13], ['Survie', 14]] },
        { k: 'cha', nom: 'Charisme', x: 41, y: 175, h: 51.5, s: 6, c: [['Intimidation', 15], ['Persuasion', 16], ['Représentation', 17], ['Tromperie', 18]] }
    ];
    function carac({ k, nom, x, y, h, s, c }) {
        cadre(x, y, 30.5, h, nom, 4.2);
        rond(x + 10, y + 12, 7.2, .5); rond(x + 10, y + 12, 6.3, .16);
        champ('mod' + k, x + 3.5, y + 6, 13, 12, 9.5, 'milieu');
        dessin(k, x + 20.2, y + 4.2, 6);
        poly([[x + 19, y + 11.2], [x + 27.4, y + 11.2], [x + 27.4, y + 17.2], [x + 23.2, y + 18.6], [x + 19, y + 17.2]], .3);
        champ(k, x + 19, y + 11, 8.4, 6.6, 5.6, 'milieu');
        let l = y + 24.6;
        [['Sauvegarde', s, 's', 'save']].concat(c.map(([a, b]) => [a, b, 'sk', 'skill'])).forEach(([a, b, p, v], i) => {
            pastille(x + 4, l - 1.1, 1.35, p + b); reglure(x + 6.3, x + 11.6, l + .3); champ(v + b, x + 6, l - 4.6, 6, 5, 4.6, 'milieu');
            const pl = i ? 'IM Fell English' : 'IM Fell English SC'; let t = i ? 3.25 : 3.1; while (mesure(a, t, pl) > 15.6) t -= .05;
            mot(x + 12.5, l, a, t, i ? '' : 'sc', 'start');
            if (!i && c.length) ligne(x + 2.5, l + 1.9, x + 28, l + 1.9, .22);
            l += i ? 5 : 6.2;
        });
    }

    function page1(e55) {
        // Identité
        cadre(8, 8, 81, 36);
        champ('charactername', 11.5, 8.9, 74, 9.5, 9); etiquette(11.5, 85.5, 18.2, 'Nom du personnage');
        champ('background', 11.5, 22, 35, 6, 5.4); etiquette(11.5, 47, 28, 'Historique');
        champ('class', 50, 22, 35, 6, 5.4); etiquette(50, 85.5, 28, 'Classe');
        champ('species', 11.5, 31.7, 35, 6, 5.4); etiquette(11.5, 47, 37.7, e55 ? 'Espèce' : 'Race');
        champ('subclass', 50, 31.7, 35, 6, 5.4); etiquette(50, 85.5, 37.7, 'Sous-classe');
        // Le niveau, dans un d20
        const X = 104, Y = 23.5, hex = [0, 1, 2, 3, 4, 5].map(i => [X + 13 * Math.sin(i * Math.PI / 3), Y - 15 * Math.cos(i * Math.PI / 3)]), tri = [[X, Y - 9.5], [X + 9.3, Y + 6.2], [X - 9.3, Y + 6.2]];
        poly(hex, .55); poly(tri, .34);
        [[0, 0], [1, 0], [5, 0], [1, 1], [2, 1], [3, 1], [3, 2], [4, 2], [5, 2]].forEach(([a, b]) => ligne(hex[a][0], hex[a][1], tri[b][0], tri[b][1], .24));
        let ha = ''; for (let i = 0; i < 9; i++) ha += `M${n(X + 11.8 - i * .1)} ${n(Y - 5 + i * 1.25)}l${n(-1.2 - i * .1)} ${n(1 + alea() * .3)}`; for (let i = 0; i < 12; i++) ha += `M${n(X + 1 + i * .75)} ${n(Y + 13.6 - i * .45)}l-.7 ${n(-1.2 - alea() * .5)}`; trait(ha, .15);
        champ('level', X - 6, Y - 5.5, 12, 11.5, 9.5, 'milieu'); mot(X, 9.6 - 2.4, 'Niveau', 3.4, 'sc');
        reglure(X - 9, X + 9, 43.4); mot(X - 9, 42.8, 'PX', 2.5, 'pale', 'start'); champ('xp', X - 5, 38.4, 14, 5.4, 4.8, 'milieu');
        // La classe d'armure, dans un bouclier
        const S = 131.5, bouclier = (d) => `M${n(S)} ${n(9 + d)}C${n(S - 4)} ${n(11 + d)} ${n(S - 8)} ${n(11.4 + d)} ${n(S - 11.5 + d)} ${n(10.8 + d)}C${n(S - 12.3 + d)} ${n(24)} ${n(S - 9.5 + d)} ${n(32)} ${n(S)} ${n(38 - d * 1.2)}C${n(S + 9.5 - d)} ${n(32)} ${n(S + 12.3 - d)} ${n(24)} ${n(S + 11.5 - d)} ${n(10.8 + d)}C${n(S + 8)} ${n(11.4 + d)} ${n(S + 4)} ${n(11 + d)} ${n(S)} ${n(9 + d)}Z`;
        trait(bouclier(0), .55); trait(bouclier(1.2), .18);
        ha = ''; for (let i = 0; i < 24; i++) { const q = i / 24, yy = 12.5 + q * 22; ha += `M${n(S + 11.4 - Math.pow(q, 2.6) * 9.6)} ${n(yy)}l-1 .75`; } trait(ha, .15);
        mot(S, 17, 'Classe', 3.2, 'sc'); mot(S, 20.2, 'd’armure', 3.2, 'sc'); champ('ac', S - 8, 20.8, 16, 11, 10, 'milieu');
        pastille(S - 6.6, 42.1, 1.35, 'shield'); mot(S - 4, 43.1, 'Bouclier', 3, '', 'start');
        // Points de vie, dés de vie, jets contre la mort
        cadre(147, 8, 55, 36);
        mot(162, 13.6, 'Points de vie', 3.6, 'sc'); champ('hp-current', 150, 14, 24, 11, 10.5, 'milieu'); etiquette(150, 174, 25.4, 'Actuels');
        champ('hp-max', 150, 30.8, 11.5, 6.6, 5.8, 'milieu'); etiquette(150, 161, 37.5, 'Maximum');
        champ('hp-temp', 163, 30.8, 11, 6.6, 5.8, 'milieu'); etiquette(163, 174, 37.5, 'Tempor.');
        ligne(176.2, 11, 176.2, 41, .24); mot(188, 13.6, 'Dés de vie', 3.6, 'sc');
        champ('hd-max', 178, 14.6, 10, 5.4, 4.8, 'milieu'); etiquette(178, 187.5, 20, 'Total'); champ('hd-spent', 189.5, 14.6, 9, 5.4, 4.8, 'milieu'); etiquette(189.5, 198.8, 20, 'Dépensés');
        ligne(178, 25.2, 198.8, 25.2, .24); mot(188, 29.4, 'Contre la mort', 3, 'sc');
        dessin('con', 178.6, 31, 4, .26); crane(180.6, 39, 4.2);
        [0, 1, 2].forEach(i => { pastille(187 + i * 4.8, 33, 1.5, 'DS' + (i + 1)); pastille(187 + i * 4.8, 39, 1.5, 'DS' + (i + 4)); });

        osEtLame(50);

        cadre(8, 56, 30.5, 23, 'Maîtrise', 4.2); mot(23.25, 62.6, 'bonus', 2.7, 'pale'); champ('pb', 13, 62.5, 20.5, 13, 11, 'milieu');
        CARACS.forEach(carac);
        cadre(8, 205.5, 30.5, 21, 'Inspiration', 4.2); if (e55) mot(23.25, 223.4, 'héroïque', 2.7, 'pale');
        { let r = ''; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, l = i % 2 ? 6 : 7.4; r += `M${n(23.25 + 4 * Math.cos(a))} ${n(215.3 + 4 * Math.sin(a))}L${n(23.25 + (l - 1.2) * Math.cos(a))} ${n(215.3 + (l - 1.2) * Math.sin(a))}`; } trait(r, .28); pastille(23.25, 215.3, 2.9, 'inspiration'); }

        cadre(8, 230, 63.5, 59, 'Entraînement et maîtrises');
        mot(11.5, 238.4, 'Armures', 3.3, 'sc', 'start');
        [['Légères', 11.5 + 1.4, 243.2], ['Intermédiaires', 41, 243.2], ['Lourdes', 12.9, 248.4], ['Boucliers', 41, 248.4]].forEach(([s, x, y], i) => { pastille(x, y, 1.35, 'armor' + (i + 1)); mot(x + 2.6, y + 1.1, s, 3.2, '', 'start'); });
        ligne(11, 252.2, 68.5, 252.2, .22); mot(11.5, 256.4, 'Armes', 3.3, 'sc', 'start'); lignes('weapons', 11.5, 257, 56.5, 11.2);
        ligne(11, 271.2, 68.5, 271.2, .22); mot(11.5, 275.2, 'Outils', 3.3, 'sc', 'start'); lignes('tools', 11.5, 276, 56.5, 5.6);

        // Colonne de droite
        [['Initiative', 'init'], ['Vitesse', 'speed'], ['Taille', 'size'], ['Perception', 'passive']].forEach(([s, k], i) => { const x = 74.5 + i * 32.63; cadre(x, 56, 29.6, 17, s, 3.9); champ(k, x + 3, 58, 23.6, 10.5, 7.4, 'milieu'); if (i === 3) mot(x + 14.8, 69.9, 'passive', 2.7, 'pale'); });
        cadre(74.5, 77, 127.5, 55, 'Armes et sorts mineurs');
        const col = [78, 117, 134.5, 164, 199];
        ['Nom', 'Bonus / DD', 'Dégâts et type', 'Notes'].forEach((s, i) => mot(col[i], 84.6, s, 3, 'pale', 'start'));
        [1, 2, 3].forEach(i => ligne(col[i] - 1.6, 82, col[i] - 1.6, 129, .16));
        for (let i = 1; i <= 6; i++) { const y = 85.4 + i * 7; [0, 1, 2, 3].forEach(j => { const w = col[j + 1] - col[j] - (j < 3 ? 3 : 0); reglure(col[j], col[j] + w, y); champ('weapons' + i + (j + 1), col[j], y - 6, w, 6, 5); }); }
        cadre(74.5, 136, 127.5, 90.5, 'Capacités de classe');
        listeCapacites(78, 140, 58, 14); mot(138.2, 223.6, 'Coche un rond à chaque utilisation. Le repos indiqué les rend tous ou en partie.', 2.6, 'pale'); ligne(138.5, 141, 138.5, 219, .16);
        cadre(74.5, 230, 62, 59, e55 ? 'Traits d’espèce' : 'Traits de race'); lignes('traits', 78, 233.5, 55.5, 50);
        cadre(140, 230, 62, 59, 'Dons'); lignes('feats', 143.5, 233.5, 55.5, 50);
    }

    // ---------- Page 2 ----------
    function page2(e55) {
        cadre(8, 9, 46, 37, 'Incantation');
        champ('spell-ability', 11.5, 11.8, 39, 6, 5.6, 'milieu'); etiquette(11.5, 50.5, 17.8, 'Caractéristique');
        [['spell-mod', 'Modificateur'], ['spell-dc', 'DD de sauvegarde'], ['spell-bonus', 'Bonus d’attaque']].forEach(([k, s], i) => { const y = 27.6 + i * 7.4; reglure(11.5, 22.5, y); champ(k, 11.5, y - 6.6, 11, 6.8, 6.4, 'milieu'); mot(24.5, y - .4, s, 3.4, 'sc', 'start'); });
        cadre(57, 9, 79, 37, 'Emplacements de sorts');
        [4, 3, 3, 3, 3, 2, 2, 1, 1].forEach((nb, i) => { const x = 60.5 + [0, 28.2, 53.6][Math.floor(i / 3)], y = 19.6 + (i % 3) * 8.4; mot(x, y, 'Niv. ' + (i + 1), 3.1, 'sc', 'start'); reglure(x + 8, x + 12, y + .4); champ('slot' + (i + 1), x + 7.4, y - 5, 5, 5.4, 5, 'milieu'); for (let j = 1; j <= nb; j++) pastille(x + 11.2 + j * 3.1, y - 1.1, 1.2, 'cbslot' + (i + 1) + j); });
        mot(96.5, 42.6, 'Coche un rond par emplacement dépensé, gomme au repos long.', 2.7, 'pale');

        cadre(8, 50, 128, 239, 'Sorts mineurs et sorts préparés');
        const col = [11.5, 20.5, 61, 77.5, 93.2, 114.6, 133];
        ['Niv.', 'Nom', 'Incantation', 'Portée', '', 'Notes'].forEach((s, i) => s && mot(col[i], 65.6, s, 3, 'pale', 'start'));
        const cx = (j) => 94.2 + j * 3.9 + (j > 2 ? 1 : 0);              // composantes, puis concentration et rituel
        ['Verbal', 'Somatique', 'Matériel', 'Concentr.', 'Rituel'].forEach((s, j) => svg.push(`<text transform="translate(${n(cx(j) + .9)} 66.4) rotate(-90)" font-size="2.6">${s}</text>`));
        [1, 2, 3, 4, 5].forEach(i => ligne(col[i] - 1.5, 55, col[i] - 1.5, 286, .16));
        for (let i = 1; i <= 30; i++) { const y = 67 + i * 7.3; ['l', '', 't', 'r', null, 'c'].forEach((q, j) => { if (q === null) return; const w = col[j + 1] - col[j] - (j < 5 ? 2.6 : 0); reglure(col[j], col[j] + w, y); champ('spell' + i + q, col[j], y - 6, w, 6, 4.8, j ? '' : 'milieu'); }); ['v', 's', 'm', 'c', 'r'].forEach((q, j) => pastille(cx(j), y - 2.4, 1.25, 'sp' + q + i)); }

        cadre(139, 9, 63, 37, 'Apparence'); lignes('appearance', 142.5, 12.5, 56, 28);
        cadre(139, 50, 63, 68, e55 ? 'Histoire et personnalité' : 'Personnalité et histoire');
        // En 5e, quatre lignes pour le caractère ; une longue histoire sans elles prend toute la place.
        if (e55 || (F.backstory && !['personality', 'ideals', 'bonds', 'flaws'].some(k => F[k]))) lignes('backstory', 142.5, 53.5, 56, 50.4);
        else {
            [['personality', 'Traits'], ['ideals', 'Idéal'], ['bonds', 'Lien'], ['flaws', 'Défaut']].forEach(([k, s], i) => { const y = 60 + i * 6.4; mot(142.5, y - .6, s, 3.1, 'sc', 'start'); reglure(154, 198.5, y); champ(k, 153.4, y - 5.6, 45.6, 5.8, 4.6); });
            lignes('backstory', 142.5, 81, 56, 22.4);
        }
        mot(142.5, 113, 'Alignement', 3.1, 'sc', 'start'); reglure(159, 198.5, 113.4); champ('alignment', 160, 107.6, 38, 6, 5.2);
        cadre(139, 122, 63, 21, 'Langues'); lignes('languages', 142.5, 125, 56, 16.8 - 3);
        cadre(139, 147, 63, 112, 'Équipement'); lignes('equipment', 142.5, 150.5, 56, 80);
        mot(170.5, 238.2, 'Objets harmonisés', 3.3, 'sc');
        [1, 2, 3].forEach(i => { const y = 238.4 + i * 5.6; pastille(144, y - 1.6, 1.35, 'attunChk' + i); reglure(147, 198.5, y); champ('attun' + i, 147.5, y - 5.6, 50, 5.8, 4.9); });
        cadre(139, 263, 63, 26, 'Pièces');
        [['cp', 'PC'], ['sp', 'PA'], ['ep', 'PE'], ['gp', 'PO'], ['pp', 'PP']].forEach(([k, s], i) => { const x = 147 + i * 11.75; rond(x, 275, 5.1, .42); rond(x, 275, 4.4, .15); champ(k, x - 4.2, 271, 8.4, 8, 5.4, 'milieu'); mot(x, 284.4, s, 3, 'sc'); });
    }

    // ---------- Les feuilles en plus ----------
    const para = (s, cls = '') => s ? `<p class="${cls}">${esc(s)}</p>` : '';
    const vides = (nb) => '<div class="objet vide"></div>'.repeat(nb);
    const ronds = (max, pris) => max > 6 ? '________ sur ' + max : Array.from({ length: max }, (_, i) =>
        `<svg viewBox="0 0 10 10"><path d="M3.8 1C7 .4 9.2 2.6 9 5.2C8.8 8 6.6 9.2 4.6 9C2 8.8 .8 6.8 1 4.6C1.2 2.4 3 .9 5.6 1.2" fill="none" stroke="#231b14" stroke-width=".9" stroke-linecap="round"/>${i < pris ? '<ellipse cx="5" cy="5" rx="2.8" ry="2.4" fill="var(--main)"/>' : ''}</svg>`).join('');
    const FEUILLES = {
        sorts: { titre: 'Mes sorts', contenu: (D) => {
            const niveaux = [...new Set(D.sorts.map(s => s.niveau))].sort((a, b) => a - b);
            return niveaux.map(v => `<h3>${v ? 'Sorts de niveau ' + v : 'Sorts mineurs'}</h3>` + D.sorts.filter(s => s.niveau === v).map(s => {
                const comp = [s.v && 'verbal', s.s && 'somatique', s.m && 'matériel' + (s.materiel ? ` (${s.materiel})` : '')].filter(Boolean).join(', ');
                return `<article><h4>${esc(s.nom)}</h4>${para([s.temps + (s.rituel ? ' ou rituel' : ''), s.portee, (s.conc ? 'concentration, ' : '') + s.duree].join(' · '), 'meta')}${para('Composantes : ' + comp, 'meta')}${para(s.desc)}</article>`;
            }).join('')).join('');
        } },
        capacites: { titre: 'Mes capacités', contenu: (D, e55) => [['classe', 'Capacités de classe'], ['espece', e55 ? 'Traits d’espèce' : 'Traits de race'], ['don', 'Dons']].map(([type, titre]) => {
            const l = D.capacites.filter(c => c.type === type);
            return l.length ? `<h3>${titre}</h3>` + l.map(c => `<article><h4>${esc(c.nom)}</h4>${c.max ? `<div class="usages">${ronds(c.max, c.pris)}<i>${c.repos ? 'repos ' + c.repos : ''}</i></div>` : ''}${para(c.desc)}</article>`).join('') : '';
        }).join('') },
        equipement: { titre: 'Mon équipement', lignes: true, contenu: (D) => D.objets.map(o => `<div class="objet"><b>${o.qte > 1 ? o.qte : ''}</b><div><h4>${esc(o.nom)}</h4>${para(o.desc)}</div></div>`).join('') },
        histoire: { titre: 'Mon histoire', contenu: () => [['appearance', 'Apparence'], ['personality', 'Traits de personnalité'], ['ideals', 'Idéal'], ['bonds', 'Lien'], ['flaws', 'Défaut'], ['backstory', 'Histoire']]
            .filter(([k]) => F[k]).map(([k, s]) => `<h3>${s}</h3><article>${para(F[k], 'main')}</article>`).join('') },
        carnet: { titre: 'Mon carnet', lignes: true, contenu: (D) => D.carnet.map(g => `<h3>${esc(g.titre)}</h3>` + g.fiches.map(c =>
            `<article>${c.nom ? `<h4>${esc(c.nom)}</h4>` : ''}${para(c.detail, 'meta')}${para(c.texte, 'main')}</article>`).join('')).join('') }
    };
    const MM = 96 / 25.4;
    /** Combien de pages prend ce texte ? Le navigateur le coule en colonnes, on compte celles qui dépassent. */
    function compter(contenu) {
        const e = doc.createElement('div'); e.className = 'suite'; e.style.visibility = 'hidden';
        e.innerHTML = `<div class="flot">${contenu}</div>`; doc.getElementById('pages').append(e);
        const l = e.firstChild.scrollWidth; e.remove();
        return Math.max(1, Math.round((l / MM + 8) / 96)) ;         // en colonnes (88 mm et 8 mm d'écart)
    }
    function preparerFeuilles(D, e55, voulues) {
        const out = []; let page = 3; ou = {};
        Object.entries(FEUILLES).forEach(([cle, f]) => {
            if (!voulues.includes(cle)) return;
            let contenu = f.contenu(D, e55);
            if (!contenu || f.lignes) {                              // des lignes libres jusqu'au bas de la page
                const cible = Math.ceil(compter(contenu || vides(1)) / 2) * 2; let nb = 1;
                while (compter(contenu + vides(nb + 1)) <= cible && nb < 90) nb++;
                contenu += vides(nb);
            }
            const nbPages = Math.ceil(compter(contenu) / 2);
            ou[cle] = page; page += nbPages;
            out.push({ titre: f.titre, contenu, nbPages });
        });
        return { feuilles: out, total: page - 1 };
    }
    const pageSuite = (f, i) => () => {
        cadre(8, 9, 194, 280, f.titre + (i ? ' (suite)' : ''), 5.4); ligne(105, 18, 105, 282, .16);
        html.push(`<div class="suite"><div class="flot" style="margin-left:${-i * 192}mm">${f.contenu}</div></div>`);
    };

    // ---------- Assembler ----------
    function rendre(bati, num, total, edition, mention) {
        svg = []; html = []; bati(edition === '5.5e');
        mot(105, 292.6, `Bones & Blades, fiche ${edition}${F.charactername ? ', ' + F.charactername : ''}, page ${num} sur ${total}`, 2.5, 'pale');
        // La licence des règles demande sa mention : elle tient dans la marge de la dernière page.
        if (num === total && mention) svg.push(`<text transform="translate(205.3 285) rotate(-90)" font-size="1.75" class="pale">${esc(mention)}</text>`);
        return `<section class="page"><svg viewBox="0 0 210 297" aria-hidden="true">${svg.join('')}</svg>${html.join('')}</section>`;
    }
    /** Un texte trop long : avec sa feuille en plus, il garde sa taille, est coupé et y renvoie.
     *  Sans feuille, les lignes s'effacent et tout s'écrit plus petit. */
    function tenir(e) {
        const petit = manuscrit ? 1 : .74, suite = e.dataset.suite, lignes = e.classList.contains('lignes');
        const deborde = () => e.scrollWidth > e.clientWidth || (lignes && e.scrollHeight > e.clientHeight + 3);
        let t = +e.dataset.t * petit; const mini = suite ? (lignes ? 9 : 3.6 * petit) : 1.6;
        e.style.fontSize = t + 'mm';
        if (lignes && !suite && deborde()) {
            e.style.lineHeight = petit < 1 ? 1.25 : 1.05;
            const g = e.parentNode.querySelector(`[data-regles="${e.dataset.k}"]`); if (g) g.remove();
        }
        while (t > mini && deborde()) { t -= .2; e.style.fontSize = t + 'mm'; }
        if (!suite || !deborde()) return;
        const texte = e.textContent, liste = e.dataset.liste === '1';
        const morceaux = texte.split(liste ? '\n' : /(?<=\s)/);
        while (morceaux.length > 1 && deborde()) { morceaux.pop(); e.textContent = morceaux.join(liste ? '\n' : '').replace(liste ? /\s+$/ : /[\s.,;:…]+$/, '') + (liste ? '\n' : '… ') + (lignes ? 'suite page ' + suite : ''); }
    }
    function dessiner(o) {
        doc = o.doc; manuscrit = o.manuscrit; des = 7;
        const D = o.donnees, e55 = o.edition === '5.5e', boite = doc.getElementById('pages');
        ({ F, C } = D);
        capacites = D.capacites.filter(c => c.type === 'classe');
        boite.className = manuscrit ? 'manuscrit' : 'imprime'; boite.innerHTML = '';
        const { feuilles, total } = preparerFeuilles(D, e55, o.feuilles);
        let num = 0; const page = (b) => rendre(b, ++num, total, o.edition, o.mention);
        boite.innerHTML = page(page1) + page(page2) + feuilles.map(f => Array.from({ length: f.nbPages }, (_, i) => page(pageSuite(f, i))).join('')).join('');
        doc.querySelectorAll('.champ').forEach(tenir);
        return total;
    }

    window.FicheDessin = { dessiner };
})();
