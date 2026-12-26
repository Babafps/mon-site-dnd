// =====================================================
// coller-contenu.js — lire un texte collé : dons, objets, états, historiques,
// races, sous-races, classes et sous-classes
//
// La suite de coller-texte.js, qui nettoie le texte et lit les sorts et les
// monstres. Même contrat : chaque lecture rend { entree, manque, note }.
// Rien n'est inventé : une case non trouvée reste vide et son nom part dans
// `manque`. `note` prévient quand le texte contenait autre chose (des
// sous-races sous une race…), à coller à part.
// =====================================================
(function () {
    'use strict';

    const { plat, titre, pouvoir, nettoyer, SOURCE } = window.CollerTexte.outils;

    const CARACS = [['str', 'Force', 'for(?:ce)?|str(?:ength)?'], ['dex', 'Dextérité', 'dex(?:terite|terity)?'], ['con', 'Constitution', 'con(?:stitution)?'],
        ['int', 'Intelligence', 'int(?:elligence)?'], ['wis', 'Sagesse', 'sag(?:esse)?|wis(?:dom)?'], ['cha', 'Charisme', 'cha(?:risme|risma)?']];
    const COMPETENCES = ['Acrobaties', 'Arcanes', 'Athlétisme', 'Discrétion', 'Dressage', 'Escamotage', 'Histoire', 'Intimidation', 'Intuition',
        'Investigation', 'Médecine', 'Nature', 'Perception', 'Persuasion', 'Religion', 'Représentation', 'Survie', 'Tromperie'];
    const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6 };

    const competencesDans = (s) => COMPETENCES.filter(c => new RegExp(`\\b${plat(c)}\\b`).test(plat(s)));
    const caracsDans = (s) => CARACS.filter(([, , m]) => new RegExp(`\\b(?:${m})\\b`).test(plat(s))).map(c => c[1]);
    const nombre = (s) => Number(String(s).replace(/\s/g, '').replace(',', '.'));

    /** Les lignes utiles : le texte propre, arrêté à la source du livre. */
    function lignesDe(texte) {
        const l = nettoyer(texte).split('\n').map(x => x.trim()).filter(Boolean);
        const fin = l.findIndex((x, i) => i > 1 && x.length < 90 && SOURCE.test(plat(x)));
        return fin > 0 ? l.slice(0, fin) : l;
    }
    /** « Armures : boucliers » → la valeur, si la ligne commence par un de ces mots. */
    function valeur(ligne, mots) {
        const m = plat(ligne).match(new RegExp(`^(?:${mots})(?: ?: ?|\\. | \\| )`));
        return m ? ligne.normalize('NFC').slice(m[0].length).trim() : null;
    }
    /** Un titre est seul sur sa ligne, court, et ne finit pas comme une phrase. */
    function estTitre(l, suivante) {
        return !!suivante && l.length <= 60 && /^[«\p{Lu}\d]/u.test(l) && !/[.!?:;,…]$/.test(l) && !l.includes('|')
            && l.split(/\s+/).length <= 9 && (suivante.length > 40 || /[.!?:]$/.test(suivante));
    }
    const nommer = (e, noms, extra = []) => Object.keys(noms).filter(k => extra.includes(k) || e[k] === undefined || e[k] === null || e[k] === ''
        || (Array.isArray(e[k]) && !e[k].length)).map(k => ({ k, nom: noms[k] }));
    const paragraphes = (s) => s.split(/\n+/).map(x => x.trim()).filter(Boolean);

    // =====================================================
    // Don, état
    // =====================================================
    function lireDon(texte) {
        const [nom, ...reste] = lignesDe(texte), e = { name: titre(nom || ''), desc: [] };
        reste.forEach((l, i) => {
            if (i < 2 && /^\[.*\]$/.test(l)) return;                 // le nom anglais entre crochets
            const direct = valeur(l, 'pre-?requis|prerequisites?');
            const entre = i < 3 && l.match(/^(.{0,40}?)\s*\((?:pré-?requis|prerequisites?) ?: ?(.*)\)$/i);
            if (direct !== null && !e.prerequisite) { e.prerequisite = direct; return; }
            if (entre && !e.prerequisite) { e.prerequisite = entre[2].trim(); if (entre[1]) e.desc.push(entre[1].trim()); return; }
            e.desc.push(l);
        });
        return { entree: e, manque: nommer(e, { name: 'le nom', desc: 'la description' }) };
    }
    function lireEtat(texte) {
        const [nom, ...reste] = lignesDe(texte);
        const e = { name: titre(nom || ''), desc: reste.filter((l, i) => i > 1 || !/^\[.*\]$/.test(l)) };
        return { entree: e, manque: nommer(e, { name: 'le nom', desc: 'la description' }) };
    }

    // =====================================================
    // Objet magique : « Objet merveilleux, peu commun (nécessite un lien) »
    // =====================================================
    const RARETE = /^(.+?), ?((?:tres |peu |very )?(?:rares?|communes?|communs?|courante?s?|common|legendaires?|legendary)|uncommon|artefacts?|artifact|(?:rarete )?variable|rarity varies|inconnue?)\b(.*)$/;
    function lireObjetMagique(texte) {
        const [nom, ...reste] = lignesDe(texte), e = { name: titre(nom || ''), desc: [] };
        reste.forEach((l, i) => {
            if (i < 2 && /^\[.*\]$/.test(l)) return;
            const net = l.normalize('NFC'), p = plat(net), m = !e.rarity && i < 5 && l.length < 220 && p.match(RARETE);
            if (!m) { e.desc.push(l); return; }
            const debut = p.indexOf(m[2], m[1].length);
            e.type = net.slice(0, m[1].length).trim();
            e.rarity = net.slice(debut, debut + m[2].length).toLowerCase();
            const apres = net.slice(debut + m[2].length);
            const lien = (apres.match(/\([^()]*(?:\([^()]*\)[^()]*)*\)/g) || []).map(x => [x, x.slice(1, -1)]).find(x => /lien|harmonis|attunement/.test(plat(x[1])));
            const autre = apres.replace(lien ? lien[0] : '', '').replace(/^,\s*/, '').trim();
            if (lien) {
                e.attunement = true;
                const qui = lien[1].match(/(?:lien|harmonisation|attunement|requise?)\s+((?:avec|par|by|pour)\b.*)$/i);
                if (qui) e.attunement_note = `(${qui[1].trim()})`;
            }
            if (autre) e.rarity += ' ' + autre;                    // « rare (+1), très rare (+2)… » : on garde tout
        });
        return { entree: e, manque: nommer(e, { name: 'le nom', type: 'le type', rarity: 'la rareté', desc: 'la description' }) };
    }

    // =====================================================
    // Équipement : une fiche, ou une ligne de tableau
    // =====================================================
    const DEGATS = 'tranchants?|perforants?|contondants?|slashing|piercing|bludgeoning|feu|froid|acide|foudre|radiants?|necrotiques?|psychiques?|de force|de poison|de tonnerre';
    const PROPRIETES = ['a deux mains', 'allonge', 'chargement', 'finesse', 'lancer', 'legere', 'lourde', 'munitions', 'polyvalente', 'speciale'];
    const EN_CLAIR = { 'a deux mains': 'à deux mains', legere: 'légère', speciale: 'spéciale' };
    const BOTTES = [['coup_double', 'coup double'], ['ecorchure', 'ecorchure'], ['enchainement', 'enchainement'], ['ouverture', 'ouverture'], ['poussee', 'poussee'],
        ['ralentissement', 'ralentissement'], ['renversement', 'renversement'], ['sape', 'sape']];
    function lireEquipement(texte) {
        const lignes = lignesDe(texte), e = { name: '', desc: [] };
        const premiere = (lignes[0] || '').normalize('NFC');
        // Une ligne de tableau : le nom s'arrête à la première donnée chiffrée.
        const coupe = premiere.includes('|') ? premiere.indexOf('|') : (premiere.search(/\s\d+(?:[.,]\d+)? ?(?:p[caeop]|kg)\b|\s\d+d\d+/i));
        e.name = titre(coupe > 0 ? premiere.slice(0, coupe).trim() : premiere, /\s*\[.*$/);
        const suite = coupe > 0 ? [premiere.slice(coupe).replace(/^[|\s]+/, ''), ...lignes.slice(1)] : lignes.slice(1);
        const donnees = [];
        suite.forEach((l, i) => {
            const p = plat(l);
            const range = (coupe > 0 && i === 0) || (l.length < 160 && /^(cout|prix|poids|degats|proprietes?|ca|classe d'armure|force|for|discretion|botte|type|categorie|cost|weight|damage|properties|mastery)\b ?[:.|]/.test(p))
                || (l.length < 60 && /^(armes? (courantes?|de guerre)|armures? (legeres?|intermediaires?|lourdes?)|boucliers?|outils?|\d+(?:[.,]\d+)? ?(p[caeop]|kg)$|\d+d\d+ )/.test(p));
            (range ? donnees : e.desc).push(l);
        });
        const d = plat(donnees.join(' | ')), tout = plat(lignes.join(' | '));
        let m;
        if ((m = d.match(/(\d[\d ]*(?:,\d+)?) ?(p[caeop])\b/))) e.cost = m[1].trim() + ' ' + m[2];
        if ((m = d.match(/(\d+(?:[.,]\d+)?) ?(kg|g)\b/))) e.weight_kg = nombre(m[1]) / (m[2] === 'g' ? 1000 : 1);
        if ((m = d.match(new RegExp(`(\\d+(?:d\\d+)?(?: ?\\+ ?\\d+)?) (?:degats? )?(?:de degats? )?(${DEGATS})`)))) {
            e.category = 'weapon'; e.damage_dice = m[1]; e.damage_type = m[2].replace(/^de /, '').replace(/([^s])$/, '$1');
            const props = PROPRIETES.filter(x => new RegExp(`\\b${x}s?\\b`).test(d) || (x === 'munitions' && /\bmunition\b/.test(d)));
            e.properties = props.map(x => EN_CLAIR[x] || x);
            const poly = d.match(/polyvalente? ?\((\d+d\d+)/); if (poly) e.versatile_damage = poly[1];
            const portee = d.match(/(\d+(?:[.,]\d+)?) ?m? ?\/ ?(\d+(?:[.,]\d+)?) ?m?\b/);
            if (portee) { e.range_normal = nombre(portee[1]); e.range_long = nombre(portee[2]); }
            const botte = BOTTES.find(([, mot]) => new RegExp(`\\b${mot}\\b`).test(d)); if (botte) e.mastery = botte[0];
            e.weapon_range = /\ba distance\b/.test(tout) || (props.includes('munitions')) ? 'Ranged' : 'Melee';
            if (/\bde guerre\b/.test(tout)) e.weapon_category = 'Martial'; else if (/\bcourantes?\b/.test(tout)) e.weapon_category = 'Simple';
        } else if ((m = d.match(/(?:\bca\b|classe d'armure)[ :.|]*\+? ?(\d{1,2})|\b(1\d) ?\+ ?(?:mod[a-z.]*\.? ?(?:de )?)?dex|\| ?(1\d) ?\| ?(?:for|str|[—–-])|\|? ?\+ ?(2)\b(?=[ |]|$)/)) && (m[1] || m[2] || m[3] || /bouclier/.test(tout))) {
            e.category = 'armor'; e.ac_base = Number(m[1] || m[2] || m[3] || m[4]);
            e.armor_category = /bouclier/.test(tout) ? 'Shield' : /max(?:imum)?\.? ?\+?2/.test(d) ? 'Medium' : /dex/.test(d) ? 'Light' : 'Heavy';
            const force = d.match(/\bfor(?:ce)?\.?[ :|]*(\d{1,2})\b/); if (force) e.str_minimum = Number(force[1]);
            if (/desavantage|desav\./.test(d)) e.stealth_disadvantage = true;
        } else if (/\boutils?\b|\binstruments?\b|\bkit\b|\bmateriel d'artisan\b/.test(plat(e.name) + ' ' + d)) e.category = 'tools';
        else e.category = 'adventuring-gear';
        const noms = { name: 'le nom', cost: 'le prix' };
        if (e.category === 'weapon') noms.weapon_category = 'la maîtrise (arme courante ou de guerre)';
        if (e.category === 'adventuring-gear') noms.desc = 'la description';
        return { entree: e, manque: nommer(e, noms), reconnu: e.category !== 'adventuring-gear' || !!e.cost || e.weight_kg != null || !!e.desc.length };
    }

    // =====================================================
    // Historique
    // =====================================================
    function lireHistorique(texte) {
        const [nom, ...brut] = lignesDe(texte), e = { name: titre(nom || ''), desc: [] };
        // Un copier-coller de PDF met souvent « Compétences : … Langues : … Équipement : … » sur une seule ligne.
        const reste = brut.flatMap(l => /^(maitrises?|competences?|skill)\b[^:]*:/.test(plat(l))
            ? l.split(/\s+(?=(?:Maîtrises? d|Outils?|Langues?|Équipement|Don)\b[^:.]{0,20} ?:)/) : [l]);
        reste.forEach(l => {
            let v;
            if (!e.skills && (v = valeur(l, "(?:maitrises? (?:de|des) )?competences?(?: maitrisees?)?|skill proficienc(?:y|ies)")) !== null && competencesDans(v).length) e.skills = competencesDans(v);
            else if (!e.tools && (v = valeur(l, "(?:maitrises? (?:d'|des |de |d’))?outils?|tool proficienc(?:y|ies)")) !== null) e.tools = v;
            else if (!e.languages && (v = valeur(l, 'langues?|languages?')) !== null) e.languages = v;
            else if (!e.equipment_text && (v = valeur(l, 'equipement|equipment')) !== null) e.equipment_text = v;
            else if (!e.feat && (v = valeur(l, 'don|feat')) !== null) e.feat = v.replace(/\s*\((?:cf|voir)[^)]*\)+\s*$/i, '');
            else if (!e.ability_scores && (v = valeur(l, 'valeurs? de caracteristiques?|caracteristiques?|ability scores?')) !== null && caracsDans(v).length) e.ability_scores = caracsDans(v);
            else e.desc.push(l);
        });
        return { entree: e, manque: nommer(e, { name: 'le nom', skills: 'les compétences', equipment_text: 'l’équipement' }) };
    }

    // =====================================================
    // Race et sous-race
    // =====================================================
    const BONUS = /^(augmentations?|ameliorations?) (de |des |du |d')?(valeurs? de |score de )?caracteristiques?|^ability score increase/;
    const DEBUT_TRAITS = /^(traits?\b|type de creature|categorie de taille|taille ?[.:]|vitesse ?[.:]|age ?[.:]|creature type|size ?[.:]|speed ?[.:])/;
    function bonusDe(phrase) {
        const p = plat(phrase), out = {};
        const tous = p.match(/(?:toutes|chacune|chaque|all|each)\b.*?\b(?:de|by) (\d)/);
        if (tous && !caracsDans(phrase).length) { CARACS.forEach(([k]) => { out[k] = Number(tous[1]); }); return out; }
        // « votre Force augmente de 2 et votre Charisme de 1 »
        const re = new RegExp(`\\b(${CARACS.map(c => c[2]).join('|')})\\b[^.;]*?\\b(?:de|by) \\+?(\\d)`, 'g'); let m;
        while ((m = re.exec(p))) { const c = CARACS.find(([, , mots]) => new RegExp(`^(?:${mots})$`).test(m[1])); if (c && out[c[0]] === undefined) out[c[0]] = Number(m[2]); }
        return out;
    }
    /** « Vitesse : 9 m » compte comme « Vitesse. 9 m ». */
    const trait = (l) => {
        const m = l.match(/^([^.:|()]{2,45}) ?: ?(\S.*)$/);
        return m && /^(type de creature|creature type|(categorie de )?taille|size|vitesse|speed|langues?|languages?|age)$/.test(plat(m[1])) ? { name: m[1].trim(), text: m[2].trim() } : pouvoir(l);
    };
    function lireRace(texte, sous) {
        const lignes = lignesDe(texte), e = { name: titre(lignes[0] || ''), desc: [], traits: [] };
        let i = lignes.findIndex((l, n) => n && /^traits?( |$)/.test(plat(l)) && l.length < 60), note = '';
        if (i < 0) i = lignes.findIndex((l, n) => n && (BONUS.test(plat(l)) || DEBUT_TRAITS.test(plat(l))));
        if (i < 0) i = lignes.findIndex((l, n) => n && trait(l));
        if (i < 0) i = lignes.length;
        e.desc = lignes.slice(1, i);
        let vus = 0;
        for (; i < lignes.length; i++) {
            const l = lignes[i], x = trait(l), p = plat(l);
            const dernier = e.traits[e.traits.length - 1];
            if (/^traits?( |$)/.test(p) && l.length < 60 && !x) { if (!e.traits.length) continue; break; }
            // Un titre après les traits, puis une nouvelle hausse de caractéristique : une sous-race commence.
            if (estTitre(l, lignes[i + 1]) && dernier && lignes.slice(i + 1, i + 14).some(n => BONUS.test(plat(n))) && vus) { note = sous ? '' : 'Les sous-races ne sont pas prises : colle-les une par une dans « Sous-races ».'; break; }
            if (x && BONUS.test(plat(x.name)) && ++vus > 1) break;
            if (x) e.traits.push({ name: x.name, text: x.text ? [x.text] : [] });
            else if (dernier) dernier.text.push(l);
            else e.desc.push(l);
        }
        const de = (r) => { const t = e.traits.find(x => r.test(plat(x.name))); return t ? t.text.join(' ') : ''; };
        const bonus = bonusDe(de(BONUS)); if (Object.keys(bonus).length) e.ability_bonuses = bonus;
        const v = de(/^(vitesse|speed)/).match(/(\d+(?:[.,]\d+)?) ?(m)(?:etres?)?\b/i); if (v) e.speed = v[1] + ' m';
        const t = plat(de(/^((categorie de )?taille|size)/)).match(/(?:taille|categorie|size)[^.]*?\b(tres petite|petite|moyenne|grande|small|medium|[pm])\b|^(petite|moyenne|grande|[pm])\b/);
        if (t) { const mot = t[1] || t[2]; e.size = { p: 'Petite', m: 'Moyenne', small: 'Petite', medium: 'Moyenne' }[mot] || mot.charAt(0).toUpperCase() + mot.slice(1); }
        const lang = de(/^(langues?|languages?)/); if (lang) e.languages = lang.split(/(?<=\.)\s/)[0].replace(/^Vous (?:pouvez|savez) parler,? (?:lire et écrire|et écrire|écrire et lire) /i, '').replace(/\.$/, '');
        const noms = sous ? { name: 'le nom', parent: 'la race parente', traits: 'les traits' } : { name: 'le nom', speed: 'la vitesse', size: 'la taille', traits: 'les traits' };
        return { entree: e, manque: nommer(e, noms), note };
    }

    // =====================================================
    // Classe et sous-classe
    // =====================================================
    /** La table des niveaux : les noms d'aptitudes de chaque niveau et les colonnes propres à la classe. */
    function lireTable(lignes) {
        const rangs = {}, cols = []; let entete = null, debut = -1, fin = -1;
        lignes.forEach((l, i) => {
            const p = plat(l);
            if (l.includes('|')) {
                const c = l.split('|').map(x => x.trim());
                if (/^niv/.test(plat(c[0])) && !entete) { entete = c; debut = debut < 0 ? i : debut; return; }
                const lv = parseInt(c[0], 10);
                if (lv >= 1 && lv <= 20 && /^\+?\d$/.test(c[1] || '') && !rangs[lv]) { rangs[lv] = { cellules: c, noms: c[2] || '' }; debut = debut < 0 ? i : debut; fin = i; }
                return;
            }
            // Sans barres (texte d'un PDF) : « 5 +3 Attaque supplémentaire 3 +2 »
            const m = l.match(/^(\d{1,2})(?:er|re|ère|e)? \+(\d) (.*)$/); if (!m || rangs[m[1]] || +m[1] > 20) { if (/^niv(eau)?\b.*\bmaitrise\b/.test(p) && debut < 0) debut = i; return; }
            rangs[m[1]] = { cellules: [], noms: m[3].replace(/(?: (?:\d+d\d+|[+-]?\d+(?:,\d+)?(?: m)?|—|–|-|illimitée?s?))+$/i, '') }; debut = debut < 0 ? i : debut; fin = i;
        });
        const noms = [];                                             // [{ nom, niveau }]
        Object.entries(rangs).forEach(([lv, r]) => {
            r.noms.split(/, (?![^(]*\))/).map(x => x.trim()).filter(x => x && !/^[—–-]$/.test(x)).forEach(nom => noms.push({ nom, niveau: Number(lv) }));
        });
        const niveaux = [];
        if (entete) entete.forEach((lab, j) => {
            const p = plat(lab);
            if (j < 3 || !lab || /^\d|emplacements?|^niv/.test(p)) return;
            if (Object.values(rangs).some(r => r.cellules.length !== entete.length)) return;   // colonnes décalées : on n'en devine aucune
            // En-tête sur deux étages : « Sorts mineurs » au-dessus de « connus ».
            const dessus = p === 'connus' && plat(lignes.slice(Math.max(0, debut - 4), debut).join(' ')).includes('mineurs');
            const connu = (dessus && entete.findIndex(x => plat(x) === 'connus') === j) || /mineurs/.test(p) ? 'cantrips_known' : p === 'connus' || /^sorts? (connus|prepares)/.test(p) ? 'spells_known' : null;
            const cle = p.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'col';
            if (!connu) cols.push({ key: cle, label: lab.replace(/,/g, ' '), field: 'class_specific' });
            Object.entries(rangs).forEach(([lv, r]) => {
                const v = r.cellules[j]; if (!v || /^[—–-]$/.test(v)) return;
                let n = niveaux.find(x => x.level === Number(lv)); if (!n) niveaux.push(n = { level: Number(lv), class_specific: {} });
                if (connu) n[connu] = v; else n.class_specific[cle] = v;
            });
        });
        const slots = !!entete && (entete.some(x => /emplacements?/.test(plat(x))) || entete.filter(x => /^\d(?:er|e)?$/.test(x)).length >= 4);
        return { noms, cols, niveaux, debut, fin, slots, pacte: !!entete && entete.some(x => /niveau (des |d')?(emplacements?|sorts?)/.test(plat(x))) };
    }

    const cleNom = (s) => plat(s).replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const niveauDans = (s) => { const m = plat(s).match(/(?:niveau|level) (\d{1,2})|(\d{1,2})(?:er|e|eme|nd|rd|th)? (?:niveau|level)/); const n = m && Number(m[1] || m[2]); return n >= 1 && n <= 20 ? n : undefined; };
    const TITRE_NIVEAU = /^(?:niveau|level) (\d{1,2}) ?[:.–-] ?(.+)$/i;
    const FAMILLES = /^(sous-classes?|voies?|archetypes?|colleges?|domaines?|cercles?|traditions?|serments?|origines?|patrons?|conclaves?|ecoles?|subclass(es)?)\b/;

    /** Les aptitudes d'un texte : chaque titre ouvre une aptitude. `connus` : ceux de la table. */
    function lireAptitudes(lignes, connus) {
        const out = []; let intro = [], reste = null;
        const table = new Map(); connus.forEach(({ nom, niveau }) => { const k = cleNom(nom); if (!table.has(k)) table.set(k, niveau); });
        const numerotes = lignes.filter(l => TITRE_NIVEAU.test(l) && l.length < 80).length > 1;
        for (let i = 0; i < lignes.length; i++) {
            const l = lignes[i], suivante = lignes[i + 1], num = l.length < 80 && l.match(TITRE_NIVEAU), k = cleNom(l);
            const seul = l.length <= 70 && !/[.!?:;,]$/.test(l) && !l.startsWith('•') && !l.includes('|');
            let nom = null, niveau;
            if (num) { nom = num[2]; niveau = Number(num[1]); }
            else if (!numerotes && table.size ? seul && table.has(k) : !numerotes && estTitre(l, suivante)) { nom = l; niveau = table.get(k); }
            // Après les aptitudes viennent les sous-classes : elles se collent à part.
            else if (connus.length && out.length > 2 && seul && FAMILLES.test(k) && estTitre(l, suivante) && out.some(a => a.level >= 11)) { reste = l; break; }
            if (nom) out.push({ name: titre(nom, /$^/), level: niveau, text: [] });
            else if (out.length) out[out.length - 1].text.push(l);
            else intro.push(l);
        }
        out.forEach(a => { if (!a.level) a.level = niveauDans(a.text.slice(0, 2).join(' ')); });
        return { aptitudes: out, intro, reste };
    }

    const ETIQUETTES = {
        de: "dv|des? de vie|des? de points? de vie|hit di(?:c)?e", armor: "armures?|formation aux armures|maitrises? (?:des |d')armures?|port des armures|armor(?: training)?",
        weapons: "armes?|maitrises? (?:des |d')armes?|weapons?(?: proficiencies)?", tools: "outils?|maitrises? (?:des |d')outils?|tools?(?: proficiencies)?",
        saves: "jets? de sauvegardes?|maitrises? (?:des |de )jets? de sauvegarde|sauvegardes?|saving throw(?:s| proficiencies)", skills: "competences?|maitrises? (?:des |de )competences?|skills?(?: proficiencies)?",
        equipement: "equipement(?: de depart)?|starting equipment"
    };
    function lireClasse(texte) {
        const lignes = lignesDe(texte), e = { name: titre(lignes[0] || '', /$^/).replace(/^(?:Le|La|L['’]) ?/, ''), desc: [], features: [] };
        e.name = e.name.charAt(0).toUpperCase() + e.name.slice(1);
        const T = lireTable(lignes), prof = {}, prises = new Set([0]);
        let dernierRepere = 0;
        const fin = T.fin > 0 ? Math.max(T.fin, 40) : 80;           // les maîtrises sont au début
        lignes.forEach((l, i) => {
            if (i > fin + 20 || l.includes('|') && T.debut >= 0 && i >= T.debut && i <= T.fin) return;
            Object.entries(ETIQUETTES).forEach(([k, mots]) => {
                if (prof[k] !== undefined) return;
                const v = valeur(l, mots); if (v === null || !v) return;
                if (k === 'de' && !/d ?\d/i.test(v)) return;
                prof[k] = v; prises.add(i); dernierRepere = Math.max(dernierRepere, i);
            });
            if (/^(pv|points de vie|hit points) (au|aux|at)\b/.test(plat(l))) { prises.add(i); dernierRepere = Math.max(dernierRepere, i); }
        });
        const de = (prof.de || '').match(/d ?(\d+)/i); if (de) e.hit_die = Number(de[1]);
        const p = e.proficiencies = { armor: prof.armor || '', weapons: prof.weapons || '', tools: prof.tools || '', saves: caracsDans(prof.saves || ''), skills: {} };
        if (prof.skills) {
            const n = plat(prof.skills).match(/\b(\d|une?|deux|trois|quatre|cinq|six)\b/);
            const from = competencesDans(prof.skills);
            p.skills = { choose: n ? Number(n[1]) || NOMBRES[n[1]] : 0, from: from.length ? from : /n'importe|au choix|any/.test(plat(prof.skills)) ? COMPETENCES.slice() : [] };
        }
        // L'équipement : la valeur de l'étiquette, ou les lignes à puces sous le titre.
        const items = prof.equipement ? [prof.equipement] : [];
        const te = lignes.findIndex(l => /^(equipement|starting equipment|equipment)( de depart)?$/.test(plat(l)));
        if (!items.length && te > 0) for (let i = te + 1; i < lignes.length && i < te + 14; i++) {
            if (lignes[i].startsWith('• ')) items.push(lignes[i].slice(2)); else if (items.length) break;
            prises.add(i); dernierRepere = Math.max(dernierRepere, i);
        }
        e.equipment = { items };

        // Tout ce qui suit les maîtrises et la table : les aptitudes.
        const depart = Math.max(dernierRepere, T.fin < 200 ? T.fin : 0, 0) + 1;
        const corps = lignes.slice(depart);
        const A = lireAptitudes(corps, T.noms);
        e.features = A.aptitudes;
        const premier = Math.min(...[...prises].filter(i => i), T.debut > 0 ? T.debut : Infinity, lignes.length);
        e.desc = lignes.slice(1, premier).filter(l => l.length > 60 || /[.!?]$/.test(l)).concat(A.intro.filter(l => l.length > 60));
        // Les niveaux où une aptitude revient (améliorations, capacité de sous-classe) : dans la table, sans texte.
        T.noms.forEach(({ nom, niveau }) => { if (!e.features.some(a => cleNom(a.name) === cleNom(nom) && a.level === niveau)) e.features.push({ name: nom, level: niveau, text: [] }); });
        e.features.sort((a, b) => (a.level || 99) - (b.level || 99));
        e.level_columns = T.cols; e.levels = T.niveaux;

        const magie = plat(lignes.join('\n')), cle = magie.match(/\b(intelligence|sagesse|charisme) est (?:votre|la) caracteristique d'incantation|caracteristique d'incantation[^.]{0,40}\b(intelligence|sagesse|charisme)\b|utilise[rz]? (?:votre |l'|la |le )?(intelligence|sagesse|charisme) (?:quand|lorsqu|comme)/);
        const lance = T.slots || (cle && e.features.some(a => /^(incantation|sorts|magie de pacte)/.test(plat(a.name))));
        const demi = /demi/.test(magie) ? false : lance && !e.features.some(a => a.level === 1 && /^(incantation|sorts|magie)/.test(plat(a.name)));
        e.spellcasting = { type: !lance ? 'none' : T.pacte || e.features.some(a => /magie de pacte|pact magic/.test(plat(a.name))) ? 'pact' : demi || /^(paladin|rodeur|ranger)/.test(plat(e.name)) ? 'half' : 'full',
            ability: lance && cle ? caracsDans(cle[1] || cle[2] || cle[3])[0] : '' };

        const noms = { name: 'le nom', hit_die: 'le dé de vie', features: 'les aptitudes', saves: 'les jets de sauvegarde', skills: 'les compétences', armor: 'les armures', weapons: 'les armes' };
        const temoin = Object.assign({}, e, { saves: p.saves, skills: p.skills.from || [], armor: p.armor, weapons: p.weapons });
        const sansNiveau = e.features.filter(a => !a.level).map(a => a.name);
        const note = [A.reste ? 'Les sous-classes ne sont pas prises : colle-les une par une dans « Sous-classes ».' : '',
            sansNiveau.length ? `Niveau à écrire toi-même pour : ${sansNiveau.slice(0, 6).join(', ')}${sansNiveau.length > 6 ? '…' : ''}.` : ''].filter(Boolean).join(' ');
        return { entree: e, manque: nommer(temoin, noms), note };
    }

    function lireSousClasse(texte) {
        const lignes = lignesDe(texte), e = { name: titre(lignes[0] || '', /$^/) };
        const A = lireAptitudes(lignes.slice(1), []);
        e.desc = A.intro; e.features = A.aptitudes;
        const sansNiveau = e.features.filter(a => !a.level).map(a => a.name);
        return { entree: e, manque: nommer(e, { name: 'le nom', parent: 'la classe parente', features: 'les aptitudes' }),
            note: sansNiveau.length ? `Niveau à écrire toi-même pour : ${sansNiveau.slice(0, 6).join(', ')}${sansNiveau.length > 6 ? '…' : ''}.` : '' };
    }

    Object.assign(window.CollerTexte, {
        lireDon, lireEtat, lireObjetMagique, lireEquipement, lireHistorique,
        lireRace: (t) => lireRace(t, false), lireSousRace: (t) => lireRace(t, true), lireClasse, lireSousClasse
    });
})();
