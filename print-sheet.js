/* ============================================================
   print-sheet.js — imprimer la fiche de personnage
   ------------------------------------------------------------
   Rassemble les données du personnage ouvert, demande ce qu'on veut
   sur le papier (avec un aperçu), puis imprime. Le dessin lui-même est
   dans fiche-dessin.js, son style dans style-fiche.css.

     PrintSheet.demander()      la fenêtre, puis l'impression (null : annulé)
     PrintSheet.print(reglages) imprime tout de suite
     PrintSheet.preparer(r)     dessine sans lancer l'imprimante
     PrintSheet.cadre(titre, css) l'iframe d'impression (cartes-sorts.js)

   Réglages : { contenu: 'remplie' | 'vierge', ecriture: 'manuscrit' | 'imprime',
     jeu: 'crayon' | 'actuel', edition: '5e' | '5.5e' (fiche vierge seulement),
     feuilles: ['sorts', 'capacites', 'equipement', 'histoire', 'carnet'] }
   ============================================================ */
(function () {
    'use strict';

    const CLE = 'dnd-impression-reglages';                 // réglages de l'appareil
    const POLICES = 'https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=IM+Fell+English:ital@0;1&family=IM+Fell+English+SC&display=swap';
    const FEUILLES = [
        ['sorts', 'Mes sorts', 'chaque sort avec sa description'],
        ['capacites', 'Mes capacités', 'capacités, traits et dons expliqués'],
        ['equipement', 'Mon équipement', 'tout le sac, avec des lignes libres'],
        ['histoire', 'Mon histoire', 'apparence et passé en entier'],
        ['carnet', 'Mon carnet', 'notes, quêtes, personnages et lieux']
    ];

    const esc = (s) => String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const net = (v) => String(v == null ? '' : v).trim();
    const liste = (v) => (Array.isArray(v) ? v.filter(Boolean) : []);

    // ---------- Collecte des données du personnage actif ----------
    const $   = id => document.getElementById(id);
    const val = id => { const el = $(id); return el ? String(el.value || '').trim() : ''; };
    const txt = id => { const el = $(id); return el ? String(el.textContent || '').trim() : ''; };
    const chk = id => { const el = $(id); return !!(el && el.checked); };
    const signed = v => { const n = parseInt(v, 10); return isNaN(n) ? String(v || '') : (n >= 0 ? '+' + n : String(n)); };
    function jstore(key) {
        try {
            const cid = localStorage.getItem('dnd-active-char'); if (!cid) return null;
            const raw = localStorage.getItem(cid + '_' + key);
            return raw && raw !== 'undefined' ? JSON.parse(raw) : null;
        } catch (e) { return null; }
    }
    // Valeur brute (non-JSON) du stockage du personnage actif (clés dnd-sheet-*)
    function rawStore(key) {
        try {
            const cid = localStorage.getItem('dnd-active-char'); if (!cid) return null;
            const v = localStorage.getItem(cid + '_' + key);
            return (v == null || v === 'undefined') ? null : v;
        } catch (e) { return null; }
    }
    // Lecture robuste : DOM d'abord, sinon repli sur le stockage local du personnage
    const val2 = id => { const v = val(id); return v || (rawStore('dnd-sheet-' + id) || ''); };
    const chk2 = id => { const el = $(id); return el ? !!el.checked : rawStore('dnd-sheet-' + id) === 'true'; };

    // Fiche 2024 : correspondance champ PDF → compétence de l'app
    const SKILLS = { skill1: 'athletics', skill2: 'acrobatics', skill3: 'stealth', skill4: 'sleight',
        skill5: 'arcana', skill6: 'history', skill7: 'investigation', skill8: 'nature', skill9: 'religion',
        skill10: 'animal', skill11: 'insight', skill12: 'medicine', skill13: 'perception', skill14: 'survival',
        skill15: 'intimidation', skill16: 'persuasion', skill17: 'performance', skill18: 'deception' };
    const SAVES = { save1: 'save-str', save2: 'save-dex', save3: 'save-con', save4: 'save-int', save5: 'save-wis', save6: 'save-cha' };
    const CBSLOTS = { 1: [11, 12, 13, 14], 2: [21, 22, 23], 3: [31, 32, 33], 4: [41, 42, 43], 5: [51, 52, 53], 6: [61, 62], 7: [71, 72], 8: [81], 9: [91] };

    /** Une description, sans sa mise en forme : le papier n'en garde que les retours à la ligne. */
    function texteSimple(brut) {
        let t = String(brut == null ? '' : brut).replace(/@\[([^\]]*)\]\((?:pnj|lieu):[^)\s]+\)/g, '$1');
        if (/<\/?[a-z][^>]*>|&[a-z#0-9]+;/i.test(t)) {
            t = t.replace(/<br\s*\/?>/gi, '\n').replace(/<li[^>]*>/gi, '\n• ').replace(/<\/(p|div|h\d|blockquote|tr|ul|ol)>/gi, '\n').replace(/<\/t[dh]>/gi, '  ');
            t = new DOMParser().parseFromString(t, 'text/html').body.textContent || '';
        }
        return t.replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
    }

    function lireSort(sp) {
        const c = sp.comp && typeof sp.comp === 'object' ? sp.comp : null, res = String(sp.res || '');
        const temps = net(sp.time), duree = net(sp.duration);
        return {
            nom: net(sp.name), niveau: parseInt(sp.level, 10) || 0, prepare: !!sp.prepared,
            temps: temps.replace(/\s*(\(rituel\)|ou rituel)/i, ''), portee: net(sp.range),
            duree: duree.replace(/^concentration\s*[,:]?\s*(jusqu.à\s*)?/i, ''), notes: net(sp.notes),
            conc: /concentration/i.test(duree),
            rituel: sp.rituel != null ? !!sp.rituel : /\brituel\b/i.test(temps),      // comme le grimoire
            v: c ? !!c.v : /\bV\b/.test(res), s: c ? !!c.s : /\bS\b/.test(res), m: c ? !!c.m : /\bM\b/.test(res),
            materiel: c ? net(c.mat) : '', desc: texteSimple(sp.desc)
        };
    }

    /** Notes, quêtes, PNJ et lieux : ce que la fiche elle-même n'a pas de case pour dire. */
    function lireCarnet() {
        const ATTITUDES = { allie: 'Allié', neutre: 'Neutre', hostile: 'Hostile', inconnu: 'Inconnu' };
        const groupe = (titre, cle, garder, detail) => ({ titre, fiches: liste(jstore(cle)).filter(garder)
            .map(x => ({ nom: net(x.title), detail: detail(x).map(net).filter(Boolean).join(' · '), texte: texteSimple(x.body) })).filter(x => x.nom || x.texte) });
        return [
            groupe('Notes', 'dnd-quick-notes', () => true, () => []),
            groupe('Quêtes en cours', 'dnd-quests', q => !q.done, () => []),
            groupe('Quêtes terminées', 'dnd-quests', q => q.done, () => []),
            groupe('Personnages rencontrés', 'dnd-npcs', () => true, x => [ATTITUDES[x.attitude], x.faction, x.rencontreLieu]),
            groupe('Lieux', 'dnd-lieux', () => true, x => [x.region, x.type])
        ].filter(g => g.fiches.length);
    }

    function collect() {
        const F = {};   // champs texte  {nom: valeur}
        const C = {};   // cases à cocher {nom: bool}

        // --- Identité (page 1) ---
        F.charactername = val2('char-name');
        F.class = val2('char-class'); F.subclass = val2('char-subclass');
        F.level = val2('char-level'); F.xp = val2('char-xp');
        F.background = val2('char-background'); F.species = val2('char-race');
        F.size = val2('char-size'); F.alignment = val2('char-alignment');

        // --- Caracs + mods ---
        ['str', 'dex', 'con', 'int', 'wis', 'cha'].forEach(a => { F[a] = val('stat-' + a); F['mod' + a] = txt('mod-' + a); });
        F.pb = signed(val('prof-bonus'));
        F.ac = val('armor-class'); F.init = signed(val('initiative'));
        F.speed = val('speed'); F.passive = val('passive-perception');
        F['hp-current'] = val('hp-current'); F['hp-max'] = val('hp-max'); F['hp-temp'] = val('hp-temp');
        const hdSize = val('hd-size');
        F['hd-max'] = val('hd-max') + (hdSize ? ' d' + hdSize.replace(/^d/i, '') : '');
        F['hd-spent'] = val('hd-spent');
        // Jets contre la mort : DS1-3 = succès (rangée haute), DS4-6 = échecs
        ['s1', 's2', 's3'].forEach((k, i) => { C['DS' + (i + 1)] = chk('death-' + k); });
        ['f1', 'f2', 'f3'].forEach((k, i) => { C['DS' + (i + 4)] = chk('death-' + k); });

        // --- Sauvegardes & compétences (valeur + maîtrise) ---
        Object.keys(SAVES).forEach((f, i) => {
            F[f] = txt('skill-val-' + SAVES[f]);
            C['s' + (i + 1)] = (parseInt(val('prof-' + SAVES[f]), 10) || 0) > 0;
        });
        Object.keys(SKILLS).forEach(f => {
            F[f] = txt('skill-val-' + SKILLS[f]);
            C['sk' + f.slice(5)] = (parseInt(val('prof-' + SKILLS[f]), 10) || 0) > 0;
        });

        // --- Bouclier & inspiration héroïque ---
        C.shield = chk2('has-shield');
        C.inspiration = chk2('heroic-inspiration');

        // --- Armes & attaques (grille 6×4 + liaison d'objets magiques) ---
        const attacks = jstore('dnd-attacks') || [];
        attacks.slice(0, 6).forEach((a, i) => {
            const r = i + 1;
            F['weapons' + r + '1'] = a.name || ''; F['weapons' + r + '2'] = a.bonus || '';
            // Le type de dégâts et les propriétés vivent désormais dans leurs
            // propres champs : on les recolle pour la feuille papier.
            F['weapons' + r + '3'] = [a.dmg, a.dmgType].filter(Boolean).join(' ');
            F['weapons' + r + '4'] = [a.notes, a.props, a.range].filter(Boolean).join(' · ');
        });
        // Objets à harmoniser : ceux du sac et des attaques, sans doublon, les liés d'abord.
        const lies = new Map();
        liste(jstore('dnd-inventory')).filter(it => it.attunement).forEach(it => lies.set(net(it.name), !!it.attuned));
        attacks.filter(a => a.reqAttune).forEach(a => lies.set(net(a.name), !!a.isAttuned || !!lies.get(net(a.name))));
        [...lies].filter(([nom]) => nom).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([nom, lie], i) => {
            F['attun' + (i + 1)] = nom; C['attunChk' + (i + 1)] = lie;
        });

        // --- Entraînements & maîtrises (bloc bas-gauche de la page 1) ---
        // ARMURES : 4 cases (Légères / Intermédiaires / Lourdes / Boucliers)
        C.armor1 = chk2('prof-armor-light'); C.armor2 = chk2('prof-armor-med');
        C.armor3 = chk2('prof-armor-heavy'); C.armor4 = chk2('prof-armor-shield');
        // ARMES : zone texte (le champ PDF « weapons » = maîtrises d'armes, PAS les attaques)
        const wp = [];
        if (chk2('prof-weapon-simple')) wp.push('Armes courantes');
        if (chk2('prof-weapon-martial')) wp.push('Armes de guerre');
        if (chk2('prof-weapon-other')) wp.push('Autres armes');
        F.weapons = wp.join(', ');
        // OUTILS : zone texte libre
        F.tools = val2('prof-tools');

        // --- Capacités, traits et dons, avec leur description et leurs utilisations ---
        const plie = (s) => net(s).toLocaleLowerCase('fr');
        const limitees = new Map(liste(jstore('dnd-abilities')).filter(a => net(a.name)).map(a => [plie(a.name), a]));
        const REPOS = { short: 'court', short_long: 'court', long: 'long', none: '' };
        const usages = (a) => a ? { max: parseInt(a.max, 10) || 0, pris: liste(a.used).length, repos: REPOS[a.regenMode || 'long'] || '' } : { max: 0, pris: 0, repos: '' };
        const TYPES = { class: 'classe', race: 'espece', feat: 'don' };
        const capacites = [], vus = new Set();
        liste(jstore('dnd-traits')).forEach(t => {
            const k = plie(t.name); if (!k || vus.has(k)) return;
            vus.add(k);
            capacites.push(Object.assign({ type: TYPES[t.type] || 'classe', nom: net(t.name), desc: texteSimple(t.desc) }, usages(limitees.get(k))));
        });
        limitees.forEach((a, k) => { if (!vus.has(k)) capacites.push(Object.assign({ type: 'classe', nom: net(a.name), desc: '' }, usages(a))); });
        const noms = (type) => capacites.filter(c => c.type === type).map(c => c.nom).join('\n');
        F.traits = noms('espece'); F.feats = noms('don');

        // --- Équipement ---
        const objets = liste(jstore('dnd-inventory')).filter(it => net(it.name)).map(it => ({
            nom: net(it.name), qte: parseInt(it.qty, 10) || 1,
            desc: [it.attuned ? 'Harmonisé.' : '', texteSimple(it.desc), texteSimple(it.notes)].filter(Boolean).join('\n')
        }));
        // La grille des armes a six lignes : les suivantes rejoignent l'équipement.
        attacks.slice(6).forEach(a => objets.push({ nom: net(a.name), qte: 1, desc: [a.bonus, a.dmg, a.dmgType].map(net).filter(Boolean).join(' ') }));
        F.equipment = objets.map(o => o.nom + (o.qte > 1 ? ' ×' + o.qte : '')).join('\n');

        // --- Langues, apparence, histoire, monnaie ---
        F.languages = val2('char-languages');
        F.appearance = texteSimple(val2('char-appearance'));
        F.backstory = texteSimple(val2('char-backstory'));
        F.cp = val('coin-pc'); F.sp = val('coin-pa'); F.ep = val('coin-pe'); F.gp = val('coin-po'); F.pp = val('coin-pp');

        // --- Magie --- (val2 : certains champs sont recalculés/vidés dans le DOM → repli stockage)
        F['spell-ability'] = ({ int: 'Intelligence', wis: 'Sagesse', cha: 'Charisme' })[val2('spellcasting-ability')] || '';
        const spellMod = val2('spell-modifier');
        F['spell-mod'] = spellMod === '' ? '' : signed(spellMod);
        F['spell-dc'] = val2('spell-save-dc');
        const spellAtk = val2('spell-attack-bonus');
        F['spell-bonus'] = spellAtk === '' ? '' : signed(spellAtk);
        const lanceur = !!F['spell-ability'];
        if (!lanceur) ['spell-mod', 'spell-dc', 'spell-bonus'].forEach(k => { F[k] = ''; });
        liste(jstore('dnd-spell-slots')).forEach((s, i) => {
            if (!(s.total > 0)) return;
            F['slot' + (i + 1)] = String(s.total);
            const pris = liste(s.used).length;
            for (let j = 1; j <= pris; j++) C['cbslot' + (i + 1) + j] = true;
        });

        // --- Sorts : la table de la page 2 (30 lignes), et la liste complète pour la feuille en plus ---
        const tous = liste(jstore('dnd-spells')).filter(sp => net(sp.name)).map(lireSort)
            .sort((a, b) => (a.niveau - b.niveau) || a.nom.localeCompare(b.nom, 'fr'));
        const marques = tous.some(s => s.prepare);         // rien de coché « préparé » : on montre tout
        const table = tous.filter(s => s.niveau === 0 || !marques || s.prepare);
        table.slice(0, table.length > 30 ? 29 : 30).forEach((s, i) => {
            const n = i + 1;
            F['spell' + n + 'l'] = String(s.niveau); F['spell' + n] = s.nom;
            F['spell' + n + 't'] = s.temps.replace(/^1 action bonus/i, 'bonus').replace(/^1 réaction/i, 'réaction').replace(/,.*$/, '');
            F['spell' + n + 'r'] = s.portee.replace(/ mètres?/g, ' m');
            F['spell' + n + 'c'] = [/^instantan/i.test(s.duree) ? '' : s.duree, s.notes].filter(Boolean).join(', ');
            C['spv' + n] = s.v; C['sps' + n] = s.s; C['spm' + n] = s.m; C['spc' + n] = s.conc; C['spr' + n] = s.rituel;
        });
        if (table.length > 30) F.spell30 = `et ${table.length - 29} autres sorts`;

        return { F, C, sorts: tous, capacites, objets, carnet: lireCarnet() };
    }

    // ---------- Les réglages ----------
    const defauts = { contenu: 'remplie', ecriture: 'manuscrit', jeu: 'crayon', feuilles: ['sorts', 'capacites', 'equipement', 'histoire'] };
    function reglagesRetenus() {
        try { return Object.assign({}, defauts, JSON.parse(localStorage.getItem(CLE)) || {}, { contenu: 'remplie' }); } catch (e) { return Object.assign({}, defauts); }
    }
    function retenir(r) { try { localStorage.setItem(CLE, JSON.stringify({ ecriture: r.ecriture, jeu: r.jeu, feuilles: r.feuilles })); } catch (e) { /* stockage plein */ } }
    const editionDuPerso = () => (window.Edition && !window.Edition.est2024() ? '5e' : '5.5e');

    /** Ce qui bouge pendant la partie part vide : une fiche imprimée resservira. */
    function viderLeJeu(D) {
        ['hp-current', 'hp-temp', 'hd-spent'].forEach(k => delete D.F[k]);
        Object.keys(D.C).filter(k => /^(DS|cbslot|inspiration)/.test(k)).forEach(k => delete D.C[k]);
        D.capacites.forEach(c => { c.pris = 0; });
    }
    /** Les feuilles en plus qui auraient quelque chose à montrer. */
    const feuillesUtiles = (D) => ({ sorts: D.sorts.length > 0, capacites: D.capacites.length > 0, equipement: D.objets.length > 0, histoire: !!(D.F.appearance || D.F.backstory), carnet: D.carnet.length > 0 });

    // ---------- L'iframe d'impression, prêtée aux autres modules ----------
    function ecrire(doc, titre, css, tete) {
        doc.open();
        doc.write('<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>' + esc(titre || 'Impression')
            + '</title>' + (tete || '') + '<style>' + (css || '') + '</style></head><body></body></html>');
        doc.close();
    }
    function cadre(titre, css, tete) {
        const old = document.getElementById('print-sheet-frame'); if (old) old.remove();
        const frame = document.createElement('iframe');
        frame.id = 'print-sheet-frame';
        frame.title = 'Impression';
        frame.setAttribute('aria-hidden', 'true');
        frame.setAttribute('tabindex', '-1');
        frame.style.cssText = 'position:fixed; right:0; bottom:0; width:0; height:0; border:0; visibility:hidden;';
        document.body.appendChild(frame);
        const doc = frame.contentDocument;
        ecrire(doc, titre, css, tete);
        const win = frame.contentWindow;
        return {
            frame, doc, win,
            /** Tenue quand les images et les polices de la page sont prêtes. */
            pret() {
                void doc.body.offsetHeight;          // la mise en page réclame les polices utilisées
                const attentes = [...doc.images].filter(im => !im.complete)
                    .map(im => new Promise(ok => { im.onload = ok; im.onerror = ok; }));
                if (doc.fonts && doc.fonts.ready) attentes.push(doc.fonts.ready.catch(() => {}));
                return Promise.all(attentes).then(() => new Promise(ok => setTimeout(ok, 60)));
            },
            imprimer() {
                try { win.focus(); win.print(); return true; } catch (e) { return false; }
            }
        };
    }

    // ---------- Dessiner la fiche dans un document ----------
    let styleFiche = null;
    async function chargerStyle() {
        if (!styleFiche) {
            const r = await fetch('style-fiche.css');
            if (!r.ok) throw new Error('style-fiche.css introuvable');
            styleFiche = await r.text();
        }
        return styleFiche;
    }
    /** Le dessin mesure ses textes : les polices doivent être là avant. Hors ligne, celles du système suivent. */
    async function preparerPolices(doc) {
        const lien = doc.createElement('link');
        lien.rel = 'stylesheet'; lien.href = POLICES;
        const pose = new Promise(ok => { lien.onload = ok; lien.onerror = ok; });
        doc.head.appendChild(lien);
        const chargees = pose.then(() => Promise.all(['500 20px Caveat', '700 20px Caveat', '20px "IM Fell English"', 'italic 20px "IM Fell English"', '20px "IM Fell English SC"'].map(f => doc.fonts.load(f)))).catch(() => {});
        await Promise.race([chargees, new Promise(ok => setTimeout(ok, 5000))]);
    }
    function dessinerDans(doc, r) {
        const vierge = r.contenu === 'vierge';
        const D = vierge ? { F: {}, C: {}, sorts: [], capacites: [], objets: [], carnet: [] } : collect();
        const utiles = feuillesUtiles(D);
        const feuilles = r.feuilles.filter(f => vierge || utiles[f]);
        if (!vierge && r.jeu !== 'actuel') viderLeJeu(D);
        const edition = vierge && r.edition ? r.edition : editionDuPerso();
        const mention = window.Edition ? window.Edition.attribution(edition === '5e' ? '2014' : '2024') : '';
        const pages = window.FicheDessin.dessiner({ doc, donnees: D, edition, manuscrit: r.ecriture !== 'imprime', feuilles, mention });
        return { pages, donnees: D, feuilles };
    }

    /** Dessine la fiche sans lancer l'imprimante. */
    async function preparer(reglages) {
        const r = Object.assign(reglagesRetenus(), reglages || {});
        const nom = r.contenu === 'vierge' ? 'vierge' : (val2('char-name') || 'personnage');
        const c = cadre('Fiche - ' + nom, await chargerStyle());
        c.doc.body.innerHTML = '<main id="pages"></main>';
        await preparerPolices(c.doc);
        const fait = dessinerDans(c.doc, r);
        await c.pret();
        return Object.assign({ cadre: c, doc: c.doc }, fait);
    }
    async function print(reglages) {
        const r = await preparer(reglages);
        return r.cadre.imprimer();
    }

    // ---------- La fenêtre : à gauche les choix, à droite la fiche ----------
    const CSS_FENETRE = `
        .dlg.imp { width: min(66rem, 100%); }
        .imp-grille { display: grid; grid-template-columns: minmax(16rem, 21rem) minmax(0, 1fr); gap: 1.6rem; }
        .bb .imp-choix fieldset { min-width: 0; margin: 0 0 1.1rem; padding: 0; border: 0; }
        .bb .imp-choix legend { padding: 0; margin: 0 0 .35rem; font: 1.2rem var(--bb-capitales); color: var(--or); }
        .imp-choix label { display: flex; align-items: center; gap: .6rem; min-height: 2.5rem; cursor: pointer; line-height: 1.25; }
        .imp-choix label small { display: block; font-size: .95rem; opacity: .8; }
        .imp-choix label:has(input:disabled) { opacity: .5; cursor: default; }
        .imp-vue { display: flex; flex-direction: column; min-width: 0; }
        .imp-vue iframe { flex: 1; width: 100%; min-height: 60vh; border: 1.5px solid var(--trait); border-radius: 14px 4px 12px 5px / 5px 12px 4px 14px; background: #cfc4b0; }
        .imp-vue p { margin: .5rem 0 0; }
        @media (max-width: 800px) { .imp-grille { grid-template-columns: minmax(0, 1fr); gap: .6rem; } .imp-vue iframe { min-height: 0; height: 58vh; flex: none; } }`;
    function poserStyle() {
        if (document.getElementById('impression-style')) return;
        const s = document.createElement('style');
        s.id = 'impression-style'; s.textContent = CSS_FENETRE;
        document.head.appendChild(s);
    }

    /** La fenêtre de choix, puis l'impression. Rend null si on renonce. */
    async function demander() {
        poserStyle();
        const css = await chargerStyle();
        const depart = reglagesRetenus(), edition = editionDuPerso(), utiles = feuillesUtiles(collect());
        let form = null, feuillesPerso = depart.feuilles, feuillesVierges = [];
        const radio = (nom, valeur, titre, detail, actif) => `<label><input type="radio" name="${nom}" value="${valeur}"${valeur === actif ? ' checked' : ''}><span>${titre}${detail ? `<small>${detail}</small>` : ''}</span></label>`;
        const lire = () => {
            const v = (nom) => (form.querySelector(`input[name="${nom}"]:checked`) || {}).value;
            return { contenu: v('imp-contenu'), ecriture: v('imp-ecriture'), jeu: v('imp-jeu'), edition: v('imp-edition'),
                feuilles: v('imp-contenu') === 'vierge' ? feuillesVierges : feuillesPerso };
        };
        const choix = await window.Dialogue.fenetre({
            titre: 'Imprimer la fiche', confirmer: 'Imprimer', annuler: 'Annuler', annule: null,
            corps(boite) {
                boite.classList.add('imp');
                form = document.createElement('div');
                form.className = 'imp-grille';
                form.innerHTML = `<div class="imp-choix">
                    <fieldset><legend>La fiche</legend>${radio('imp-contenu', 'remplie', 'Remplie avec ce personnage', '', 'remplie')}${radio('imp-contenu', 'vierge', 'Vierge, à remplir à la main', '', 'remplie')}</fieldset>
                    <fieldset data-pour="vierge"><legend>Règles</legend>${radio('imp-edition', '5e', '5e', '', edition)}${radio('imp-edition', '5.5e', '5.5e', '', edition)}</fieldset>
                    <fieldset data-pour="remplie"><legend>Écriture</legend>${radio('imp-ecriture', 'manuscrit', 'À la main', '', depart.ecriture)}${radio('imp-ecriture', 'imprime', 'Imprimée', '', depart.ecriture)}</fieldset>
                    <fieldset data-pour="remplie"><legend>Ce qui change en jouant</legend>${radio('imp-jeu', 'crayon', 'Laissé vide', 'PV actuels et ronds à remplir au crayon', depart.jeu)}${radio('imp-jeu', 'actuel', 'Comme maintenant', 'PV et ronds dans leur état actuel', depart.jeu)}</fieldset>
                    <fieldset><legend>Feuilles en plus</legend>${FEUILLES.map(([cle, titre, detail]) => `<label><input type="checkbox" value="${cle}"><span>${titre}<small data-detail="${detail}"></small></span></label>`).join('')}</fieldset>
                </div><div class="imp-vue"><iframe title="Aperçu de la fiche"></iframe><p role="status"></p></div>`;
                const cadreVue = form.querySelector('iframe'), etat = form.querySelector('[role="status"]');
                const cases = [...form.querySelectorAll('input[type="checkbox"]')];
                let doc = null;
                // L'aperçu réduit les pages à la largeur de la fenêtre ; le papier garde la vraie taille.
                const ajuster = () => { if (!doc || !doc.defaultView) return; const z = Math.min(1, (doc.documentElement.clientWidth - 24) / 794); if (z > 0) doc.querySelectorAll('.page').forEach(p => { p.style.zoom = z; }); };
                const accorder = () => {
                    const vierge = lire().contenu === 'vierge', voulues = lire().feuilles;
                    form.querySelectorAll('[data-pour]').forEach(f => { f.hidden = f.dataset.pour !== (vierge ? 'vierge' : 'remplie'); });
                    cases.forEach(c => {
                        const libre = vierge || utiles[c.value], d = c.parentNode.querySelector('small');
                        c.disabled = !libre; c.checked = libre && voulues.includes(c.value);
                        d.textContent = vierge ? 'des lignes à remplir' : libre ? d.dataset.detail : 'rien à y mettre pour l’instant';
                    });
                };
                const montrer = () => {
                    if (!doc) return;
                    try {
                        const { pages } = dessinerDans(doc, lire());
                        etat.textContent = `${pages} pages. Pour garder un fichier, choisis « Enregistrer en PDF » comme imprimante.`;
                    } catch (e) { console.warn('[impression] aperçu', e); etat.textContent = 'L’aperçu n’a pas pu se dessiner.'; }
                    ajuster();
                };
                form.addEventListener('change', (e) => {
                    if (e.target.type === 'checkbox') {
                        const cochees = cases.filter(c => c.checked).map(c => c.value);
                        // Une feuille vide pour ce personnage garde le choix fait pour les autres.
                        if (lire().contenu === 'vierge') feuillesVierges = cochees;
                        else feuillesPerso = cochees.concat(feuillesPerso.filter(f => !utiles[f]));
                    }
                    accorder(); montrer();
                });
                accorder();
                etat.textContent = 'La fiche se dessine…';
                // Un cadre n'a de document qu'une fois posé dans la page.
                requestAnimationFrame(async () => {
                    const d = cadreVue.contentDocument; if (!d) return;
                    ecrire(d, 'Aperçu', css);
                    d.body.innerHTML = '<main id="pages"></main>';
                    // Échap doit fermer la fenêtre même quand on lit l'aperçu.
                    d.addEventListener('keydown', (e) => { if (e.key === 'Escape') boite.querySelector('[data-dlg="annuler"]').click(); });
                    await preparerPolices(d);
                    if (!cadreVue.isConnected) return;
                    doc = d; montrer();
                    if (window.ResizeObserver) new ResizeObserver(ajuster).observe(cadreVue);
                });
                return form;
            },
            resultat: lire
        });
        if (!choix) return null;
        if (choix.contenu !== 'vierge') retenir(choix);
        return print(choix);
    }

    window.PrintSheet = { print, demander, preparer, cadre, _collect: collect };
})();
