// =====================================================
// coller-texte.js — un texte copié ailleurs devient propre, puis des cases remplies
//
// Chargé avec « Mon contenu ». Deux parties, sans aucun affichage :
//   1. le nettoyage : liens, numéros de notes en exposant, tirets décoratifs,
//      mots coupés en fin de ligne, espaces invisibles, menus du site…
//   2. la lecture d'un sort : nom, niveau, école, portée, durée…
//   3. la lecture d'un monstre : CA, points de vie, caractéristiques, actions…
//
// Ce qui n'est pas reconnu n'est jamais inventé : la case reste vide et son nom
// est rendu dans `manque`, pour que l'écran le signale.
// Rien ne sort du navigateur.
// =====================================================
(function () {
    'use strict';

    const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’´`‘]/g, "'").toLowerCase().trim();

    // =====================================================
    // 1. Le nettoyage
    // =====================================================
    const PETITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

    /** Une page copiée garde sa mise en forme : elle dit ce qui est un lien, une
     *  note ou un bouton, ce que le texte seul ne dit plus. */
    function depuisHtml(html) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        doc.querySelectorAll('script, style, noscript, button, input, select, textarea, nav, svg, img, iframe, [hidden], [aria-hidden="true"]').forEach(e => e.remove());
        doc.querySelectorAll('sup').forEach(e => {
            const t = e.textContent.trim();
            const avant = (e.previousSibling && e.previousSibling.textContent) || '';
            if (/^[23]$/.test(t) && /(^|[\s\d])[cdk]?m$/.test(avant)) e.textContent = PETITS[t];      // m², m³
            else if (!/^(e|er|re|ere|ère|ème|nd|nde|st|rd|th)$/i.test(t)) e.remove();                 // 3e reste, [2] part
        });
        // AideDD : le texte d'ambiance suit les actions sans titre. On lui en donne un.
        if (doc.querySelector('.carac, .car1')) doc.querySelectorAll('.description').forEach(e => { if (e.textContent.trim()) e.prepend('Description\n'); });
        doc.querySelectorAll('td br, th br').forEach(e => e.replaceWith(' '));
        doc.querySelectorAll('br').forEach(e => e.replaceWith('\n'));
        doc.querySelectorAll('li').forEach(e => { e.prepend('\n• '); });
        // Une ligne de tableau tient sur une ligne : « 5 | +3 | Attaque supplémentaire »
        doc.querySelectorAll('tr').forEach(e => { if (!e.querySelector('table')) e.textContent = [...e.children].map(c => c.textContent.replace(/\s+/g, ' ').trim()).join(' | '); });
        doc.querySelectorAll('p, div, h1, h2, h3, h4, h5, h6, li, ul, ol, tr, table, section, article, header, footer, blockquote, dt, dd').forEach(e => { e.prepend('\n'); e.append('\n'); });
        return doc.body.textContent;
    }

    // Des lignes qui ne sont que du décor de site ou de livre.
    const DECOR = /^(partager|imprimer|copier( le lien)?|modifier( le code)?|editer|retour( (a la (liste|page).*|a l'accueil|au sommaire|aux sorts|en haut))?|haut de page|sommaire|accueil|menu|rechercher|voir aussi|en savoir plus|lire la suite|tweeter|facebook|share|print|copy|edit|back( to top)?|publicite|advertisement|cookies?.*|tous droits reserves.*|©.*|page \d+( ?(\/|sur|of) ?\d+)?)$/;
    // « demi-elfe », « choisissez-vous » : ce trait d'union-là fait partie du mot.
    const VRAI_TIRET = /(^|[\s'(])(demi|semi|mi|non|sous|contre|avant|apres|peut|c'est|quelques|au|par|la|ci|celui|celle|ceux|lui|elle|eux|vous|nous|soi)$/;
    const APRES_TIRET = /^(vous|il|ils|elle|elles|on|je|tu|nous|moi|toi|le|la|les|lui|leur|y|en|ci|t|ce|meme|memes|dela|dessus|dessous|elfe|orc|a-dire)\b/;

    // Une ligne ne peut pas finir là-dessus : la phrase continue dessous.
    const FIN_OUVERTE = /([,(]|(^|[\s'])(de|du|des|un|une|le|la|les|a|au|aux|et|ou|par|en|avec|pour|sur|dans|votre|sa|son|ses))$/;

    // « Armes : … », « Coût : … » : une nouvelle case commence, on ne recolle pas.
    const CASE = /^(armures?|armes?|outils?|jets? de sauvegarde|competences?|maitrises? [^:]{0,30}|equipement|langues?|don|des? de vie|dv|cout|prix|poids|degats|proprietes?|prerequis) ?:/;

    function nettoyer(brut) {
        let t = String(brut || '').replace(/\r\n?/g, '\n');

        // Caractères invisibles ou décoratifs
        t = t.replace(/[\u00AD\u200B-\u200F\u2028-\u202E\u2060-\u2064\uFEFF]/g, '')
            .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000\t]/g, ' ')
            .replace(/[\uE000-\uF8FF\uFFFD]/g, '')
            .replace(/(?![©®™])\p{Extended_Pictographic}\uFE0F?/gu, '')
            .replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/ﬀ/g, 'ff').replace(/ﬃ/g, 'ffi').replace(/ﬄ/g, 'ffl')
            .replace(/´/g, '’');

        // Liens et mise en forme écrite en toutes lettres
        t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
            .replace(/\[([^\]\n]+)\]\((?:https?:|\/|#|\.)[^)]*\)/g, '$1')
            .replace(/[(<[]?\bhttps?:\/\/[^\s)>\]]+[)>\]]?|\bwww\.[^\s)>\]]+/g, '')
            .replace(/<\/?[a-z][^<>\n]*>/gi, '')
            .replace(/(\*\*|__)(\S(?:[^\n]*?\S)?)\1/g, '$2')
            .replace(/(^|[\s(])[*_](\S(?:[^*_\n]*?\S)?)[*_](?=[\s).,;:!?]|$)/gm, '$1$2')
            .replace(/^#{1,6} +/gm, '');

        // Appels de note : [1], [note 2], ¹², †, et le chiffre collé à un mot (« flammes2, »)
        t = t.replace(/ ?\[(?:\d{1,3}|[a-z]|note \d+|modifier[^\]]*|edit)\]/gi, '')
            .replace(new RegExp(`(\\b[cdk]?m)([²³])|[${PETITS}]+`, 'g'), (tout, unite, chiffre) => unite ? unite + chiffre : '')
            .replace(/[†‡]/g, '')
            .replace(/([a-zà-öø-ÿ]{4,})\d{1,2}(?=[\s.,;:!?)]|$)/g, (tout, mot) => /^(niveau|rang|page|table|sort)s?$/.test(plat(mot)) ? tout : mot)
            .replace(/(\p{L})\*+(?=[\s.,;:!?)]|$)/gu, '$1');

        // Lignes : décor retiré, tirets de liste unifiés
        let lignes = t.split('\n').map(l => l.replace(/ {2,}/g, ' ').trim()).map(l => {
            if (/^[\s\-–—_=~*•·.#|+<>›»«]+$/.test(l)) return '';
            if (DECOR.test(plat(l))) return '';
            l = l.replace(/^[|>]+ ?/, '').replace(/ ?\|+$/, '').replace(/\s*[-–—_=~]{3,}\s*$/, '').replace(/^[-–—_=~]{3,}\s*/, '');
            return l.replace(/^(?:[-–—*·▪■●◦○►▶‣]+)\s+(?=\S)/, '• ').replace(/^•\s*/, '• ');
        });
        // Un numéro de page est seul entre deux phrases ; dans un tableau, ses voisins sont courts aussi.
        const voisin = (i, pas) => { do i += pas; while (lignes[i] === ''); return lignes[i] || ''; };
        lignes = lignes.map((l, i) => (/^\d{1,3}$/.test(l) && voisin(i, -1).length > 5 && voisin(i, 1).length > 5 && !CARACS.some(([, m]) => new RegExp(`^(?:${m})$`).test(plat(voisin(i, -1))))) || (/^\d{1,3}$/.test(l) && !voisin(i, 1)) ? '' : l);
        // Une seule puce dans tout le texte : ce n'était pas une liste, juste un tiret perdu.
        if (lignes.join('').split('•').length === 2) lignes = lignes.map(l => l.replace(/^• /, ''));

        // Une liste écrite à la suite : une puce par ligne.
        lignes = lignes.flatMap(l => l.startsWith('• ') ? l.split(/ (?=• )/) : [l]);

        // Phrases coupées en fin de ligne (textes venus d'un PDF). Dans un texte normal,
        // une ligne est une vraie ligne : on ne recolle que ce qui est coupé à coup sûr.
        const texteCoupe = lignes.filter((l, i) => i && /^\p{Ll}/u.test(l) && /[\p{L},-]$/u.test(lignes[i - 1])).length >= 2;
        const sorties = [];
        lignes.forEach(l => {
            const p = sorties.length - 1, prec = sorties[p];
            if (!l || !prec || l.startsWith('• ')) { sorties.push(l); return; }
            const coupe = prec.match(/^(.*\p{L})-$/u);
            if (coupe && /^\p{Ll}/u.test(l)) {
                const garde = VRAI_TIRET.test(plat(coupe[1])) || APRES_TIRET.test(plat(l));
                sorties[p] = coupe[1] + (garde ? '-' : '') + l;
            } else if (!CASE.test(plat(l)) && !etiquette(l) && !caseMonstre(l) && !rubrique(l) && !rubrique(prec) && !/ de taille [^,]+, /.test(l) && !PLUS_HAUT.test(plat(l)) && !classesDe(l).length && !SOURCE.test(plat(l)) && !estNiveau(l) && !estNiveau(prec) && (/^\p{Ll}/u.test(l) && !/[.!?:]$/.test(prec) || FIN_OUVERTE.test(plat(prec))
                || (texteCoupe && prec.length >= 45 && !/[.!?:;»)…]$/.test(prec)))) sorties[p] = prec + ' ' + l;
            else sorties.push(l);
        });

        return sorties.join('\n')
            .replace(/ +([,.)\]])/g, '$1').replace(/([([]) +/g, '$1')
            .replace(/,(?: ?,)+/g, ',').replace(/\.{4,}/g, '…')
            .replace(/(\S) -(?: -)+ /g, '$1 – ').replace(/ -- /g, ' – ')
            .replace(/\(\s*\)|\[\s*\]/g, '')
            .replace(/ {2,}/g, ' ').replace(/ +$/gm, '').replace(/^ +/gm, '')
            .replace(/\n{3,}/g, '\n\n').trim();
    }

    // =====================================================
    // 2. Lire un sort
    // =====================================================
    const CHAMPS = [
        ['casting_time', "temps d'incantation|duree d'incantation|incantation|casting time"],
        ['range', 'portee|range'],
        ['components', 'composantes?|components?'],
        ['duration', 'duree|duration'],
        ['classes', 'classes?|listes? de sorts?|spell lists?']
    ];
    const ECOLES = [
        ['Abjuration', 'abjuration'], ['Divination', 'divination'], ['Enchantement', 'enchantement|enchantment'], ['Évocation', 'evocation'],
        ['Illusion', 'illusion'], ['Invocation', 'invocation|conjuration'], ['Nécromancie', 'necromancie|necromancy'], ['Transmutation', 'transmutation']
    ];
    const CLASSES = {
        artificier: 'Artificier', barde: 'Barde', clerc: 'Clerc', pretre: 'Clerc', druide: 'Druide', ensorceleur: 'Ensorceleur', magicien: 'Magicien',
        occultiste: 'Occultiste', sorcier: 'Occultiste', paladin: 'Paladin', rodeur: 'Rôdeur',
        artificer: 'Artificier', bard: 'Barde', cleric: 'Clerc', druid: 'Druide', sorcerer: 'Ensorceleur', wizard: 'Magicien', warlock: 'Occultiste', ranger: 'Rôdeur'
    };
    const PLUS_HAUT = /^(aux? niveaux? superieurs?|a plus haut niveau|a un niveau superieur|(utilise[rz] un )?emplacement(s)?( de sorts?)? de niveau(x)? superieur(s)?|amelioration (du |de )?(sort mineur|tour de magie)|at higher levels?|using a higher-level spell slot|cantrip upgrade)\s*[.:–-]?\s*/;
    const SOURCE = /^(source ?(?::.*)?|.*\b(player's handbook|manuel des joueurs|livre des joueurs|basic rules|dungeon master's guide|xanathar|tasha|elemental evil|sword coast|monster manual|manuel des monstres|bestiaire)\b.*|.*\((srd|br)\b[^)]*\)|srd ?[\d.]*|p(age|\.)? ?\d+)$/;

    function etiquette(ligne) {
        const p = plat(ligne);
        for (const [k, mots] of CHAMPS) {
            const m = p.match(new RegExp(`^(?:${mots}) ?[:.] ?`));
            if (m) return [k, ligne.normalize('NFC').slice(m[0].length).trim()];
        }
        return null;
    }
    function niveauDe(p) {
        if (/sort mineur|tour de magie|cantrip/.test(p)) return 0;
        const m = p.match(/(?:niveau|level|niv\.?) ?(\d)\b|\b(\d) ?(?:er|e|eme|st|nd|rd|th)?[ -](?:niveau|level)/);
        return m ? Number(m[1] || m[2]) : null;
    }
    const ecoleDe = (p) => (ECOLES.find(([, mots]) => new RegExp(`\\b(${mots})\\b`).test(p)) || [])[0];
    function estNiveau(ligne) { const p = plat(ligne); return p.length < 110 && niveauDe(p) !== null && !!ecoleDe(p); }
    /** « Ensorceleur, Magicien » → les classes, ou rien si la ligne dit autre chose. */
    function classesDe(texte) {
        const mots = plat(texte).split(/[,;/•|]| et | and |\s+/).map(s => s.replace(/[.:]$/, '')).filter(Boolean);
        return mots.length && mots.every(m => CLASSES[m]) ? [...new Set(mots.map(m => CLASSES[m]))] : [];
    }
    const titre = (s, coupe = /\s*[[(].*$/) => {
        const n = s.replace(coupe, '').replace(/[.:]$/, '').trim();
        return n.length > 3 && n === n.toUpperCase() ? n.charAt(0) + n.slice(1).toLowerCase() : n;
    };

    /** Rend { entree, manque } : l'entrée à la forme du site, et les cases non trouvées. */
    function lireSort(texte) {
        // Parfois tout est sur une ligne : on remet chaque rubrique sur la sienne.
        const separe = nettoyer(texte).replace(/([^\n]) +(?=(?:Temps d[’']incantation|Durée d[’']incantation|Portée|Composantes?|Durée|Casting Time|Range|Components?|Duration) ?:)/g, '$1\n');
        const lignes = separe.split('\n').map(l => l.trim()).filter(Boolean);
        const e = { name: '', desc: [] }, classes = [], avant = [];
        let dansTexte = false, plusHaut = null;

        for (const l of lignes) {
            const p = plat(l), et = dansTexte && !/^(classe|liste|spell list)/.test(p) ? null : etiquette(l);
            if (et) {
                const [k, v] = et;
                if (k === 'classes') { const c = classesDe(v); if (c.length) { classes.push(...c); continue; } }
                else if (e[k] === undefined) { e[k] = v; if (k === 'duration') dansTexte = true; continue; }
            }
            if (!dansTexte && e.level === undefined && estNiveau(l)) {
                e.level = niveauDe(p); e.school = ecoleDe(p);
                if (/rituel|ritual/.test(p)) e.ritual = true;
                (l.match(/\(([^)]*)\)/g) || []).forEach(x => classes.push(...classesDe(x.slice(1, -1))));
                continue;
            }
            const c = classesDe(l);
            if (c.length && l.length < 90) { classes.push(...c); continue; }
            if (e.casting_time === undefined && e.level === undefined) { avant.push(l); continue; }
            // Avant la durée, une ligne sans rubrique est la suite de la précédente.
            if (!dansTexte && ['casting_time', 'range', 'components'].some(k => e[k] !== undefined) && e.duration === undefined) {
                const k = ['components', 'range', 'casting_time'].find(x => e[x] !== undefined); e[k] += ' ' + l; continue;
            }
            if (SOURCE.test(p) && l.length < 90) { if (e.desc.length) break; continue; }   // après la source, il n'y a plus que des liens
            const haut = p.match(PLUS_HAUT);
            if (haut) { plusHaut = [l.normalize('NFC').slice(haut[0].length).trim()].filter(Boolean); continue; }
            if (plusHaut) plusHaut.push(l); else e.desc.push(l);
        }

        // Le nom : la dernière ligne avant le niveau qui ne soit pas la traduction entre crochets.
        const noms = avant.filter(l => !/^\[.*\]$/.test(l) && l.length < 70);
        e.name = titre(noms[noms.length - 1] || '');
        if (plusHaut && plusHaut.length) e.higher_levels = plusHaut.join('\n');
        if (classes.length) e.classes = [...new Set(classes)];
        if (/rituel|ritual/.test(plat(e.casting_time))) e.ritual = true;
        if (/^concentration/.test(plat(e.duration))) e.concentration = true;

        const NOMS = { name: 'le nom', level: 'le niveau', school: 'l’école', casting_time: 'le temps d’incantation', range: 'la portée', components: 'les composantes', duration: 'la durée', classes: 'les classes', desc: 'la description' };
        const manque = Object.keys(NOMS).filter(k => e[k] === undefined || e[k] === '' || (Array.isArray(e[k]) && !e[k].length)).map(k => ({ k, nom: NOMS[k] }));
        return { entree: e, manque };
    }

    // =====================================================
    // 3. Lire un monstre
    // =====================================================
    const CASES = [
        ['ac', "classe d'armure|ca|armor class|ac"], ['hp', 'points de vie|pv|hit points|hp'], ['speed', 'vitesse|speed'], ['initiative', 'initiative'],
        ['saves', 'jets? de sauvegarde|js|jds|saving throws'], ['skills', 'competences?|skills'],
        ['vulnerabilities', 'vulnerabilites?(?: (?:aux|contre les) degats| \\(degats\\))?|(?:damage )?vulnerabilities'],
        ['condition_immunities', 'immunites? (?:(?:aux|contre les) etats|\\(etats\\))|condition immunities'],
        ['resistances', 'resistances?(?! (?:legendaire|a la magie))(?: (?:aux|contre les) degats| \\(degats\\))?|(?:damage )?resistances'],
        ['immunities', 'immunites?(?: (?:aux|contre les) degats| \\(degats\\))?|(?:damage )?immunities'],
        ['gear', 'equipement|gear'], ['senses', 'sens|senses'], ['languages', 'langues?|languages'],
        ['cr', 'facteur de puissance|puissance|fp|dangerosite|challenge(?: rating)?|cr'], ['_', 'bonus de maitrise|proficiency bonus']
    ].map(([k, mots]) => [k, new RegExp(`^(?:${mots})(?: ?: ?| )(?=\\S)`)]);
    const RUBRIQUES = [
        ['traits', /^(traits|capacites|aptitudes)$/], ['actions', /^actions$/], ['bonus_actions', /^(actions? bonus|bonus actions)$/],
        ['reactions', /^(reactions?)$/], ['legendary_actions', /^(actions? legendaires?|legendary actions)$/], ['desc', /^description$/]
    ];
    const CARACS = [['str', 'for(?:ce)?|str(?:ength)?'], ['dex', 'dex(?:terite|terity)?'], ['con', 'con(?:stitution)?'],
        ['int', 'int(?:elligence)?'], ['wis', 'sag(?:esse)?|wis(?:dom)?'], ['cha', 'cha(?:risme|risma)?']];
    const ETATS = /^(a terre|agrippee?|assourdie?|aveuglee?|charmee?|effrayee?|empoisonnee?|entravee?|epuisement|etourdie?|inconsciente?|invisible|neutralisee?|incapable d'agir|paralysee?|petrifiee?|prone|grappled|deafened|blinded|charmed|frightened|poisoned|restrained|exhaustion|stunned|unconscious|incapacitated|paralyzed|petrified)$/;
    // Un paragraphe qui commence ainsi continue le précédent : ce n'est pas le nom d'un pouvoir.
    const SUITE = /^(•|(le|la|les|un|une|si|lorsque?|quand|chaque|il|elle|ils|elles|en|ce|cet|cette|ces|son|sa|ses|a|au|aux|tant|toute?|tous|toutes|pour|dans|sur|une fois|jusqu|apres|avant|the|if|when|each|it|a)\b(?!-)|l'|d'|s'il|lorsqu')/;

    const rubrique = (l) => (RUBRIQUES.find(([, r]) => r.test(plat(l).replace(/[.:]$/, ''))) || [])[0];
    function caseMonstre(ligne) {
        const p = plat(ligne);
        for (const [k, r] of CASES) { const m = p.match(r); if (m) return [k, ligne.normalize('NFC').slice(m[0].length).trim()]; }
        return null;
    }
    /** « Morsure (Recharge 5–6). Le loup… » → le nom et le texte. */
    function pouvoir(l) {
        const m = l.match(/^((?:\([^)]*\)|[^.:!?()])+)\. *(.*)$/);
        if (!m || SUITE.test(plat(l)) || m[1].replace(/\([^)]*\)/g, '').trim().split(/\s+/).length > 9) return null;
        return { name: m[1].trim(), text: m[2].trim() };
    }
    function caracteristiques(entete, e) {
        const p = plat(entete).replace(/[−–—]/g, '-').replace(/\s+/g, ' '), ab = {}, js = [];
        CARACS.forEach(([k, mots], i) => {
            const m = p.match(new RegExp(`\\b(?:${mots})\\b[ |:.]*(\\d{1,2})\\b(?: ?\\(?([+-] ?\\d+)\\)? ([+-] ?\\d+))?`));
            if (!m) return;
            ab[k] = Number(m[1]);
            // 5.5e : modificateur puis jet de sauvegarde. On ne note que ceux qui diffèrent.
            if (m[3] && m[2] !== m[3]) js.push(['For', 'Dex', 'Con', 'Int', 'Sag', 'Cha'][i] + ' ' + m[3].replace(' ', ''));
        });
        // Les six noms, puis les six valeurs en dessous.
        if (Object.keys(ab).length < 6) {
            const ligne = p.match(/\bcha(?:risme|risma)?\b((?:[ |]*\d{1,2} ?\([+-] ?\d+\)){6})/);
            if (ligne) (ligne[1].match(/\d{1,2}(?= ?\()/g) || []).forEach((v, i) => { ab[CARACS[i][0]] = Number(v); });
        }
        if (Object.keys(ab).length) e.abilities = ab;
        if (js.length && !e.saves) e.saves = js.join(', ');
    }
    function tailleEtType(l, e) {
        const fr = l.match(/^(.*) de (?:taille (.+?)|(très petite|petite|moyenne|grande|très grande) taille), *(.+)$/i);
        const en = l.match(/^(Tiny|Small|Medium|Large|Huge|Gargantuan)(?: or \w+)? (.+?), *(.+)$/i);
        if (fr) { e.type = fr[1].trim(); e.size = (fr[2] || fr[3]).trim(); e.alignment = fr[4].trim(); }
        else if (en) { e.size = en[1]; e.type = en[2].trim(); e.alignment = en[3].trim(); }
        return !!(fr || en);
    }

    function lireMonstre(texte) {
        const lignes = nettoyer(texte).split('\n').map(l => l.trim()).filter(Boolean);
        const e = { name: '' }, avant = [], entete = [];
        let ou = null;                                          // null : l'en-tête ; sinon la rubrique en cours
        for (const l of lignes) {
            const p = plat(l);
            if (ou && SOURCE.test(p) && l.length < 90) break;     // après la source, il n'y a plus que des liens
            const r = rubrique(l);
            if (r) { ou = r; e[ou] = e[ou] || []; continue; }
            if (!ou) {
                if (!e.type && tailleEtType(l, e)) continue;
                const c = caseMonstre(l);
                if (c && (e.cr === undefined || c[0] === '_') && e[c[0]] === undefined) { if (c[0] !== '_') e[c[0]] = c[1]; continue; }
                if (e.cr === undefined || /^[+\d]/.test(l) || l.length < 4) { (e.type || e.ac ? entete : avant).push(l); continue; }
                ou = 'traits'; e.traits = [];
            }
            if (ou === 'desc') { e.desc.push(l); continue; }
            const liste = e[ou], x = pouvoir(l);
            if (x) liste.push(x);
            else if (liste.length) liste[liste.length - 1].text += (liste[liste.length - 1].text ? '\n\n' : '') + l;
            else if (ou === 'legendary_actions') e.legendary_intro = (e.legendary_intro ? e.legendary_intro + ' ' : '') + l;
            else liste.push({ name: 'À nommer', text: l });       // sans nom, il serait perdu à l'enregistrement
        }

        const noms = avant.filter(l => !/^\[.*\]$/.test(l) && l.length < 70);
        e.name = titre(noms[noms.length - 1] || '', /\s*\[.*$/);
        caracteristiques(entete.join(' '), e);
        const detail = (k, reste) => {                          // « 17 (armure naturelle) » → 17 et le détail
            const m = String(e[k] || '').match(/^(\d+)\s*(?:\((.*)\))?(.*)$/); if (!m) return;
            e[k] = m[1]; const d = (m[2] || m[3] || '').trim(); if (d) e[reste] = d;
        };
        detail('ac', 'ac_desc'); detail('hp', 'hp_roll');
        if (e.cr !== undefined) {
            const px = e.cr.match(/(\d[\d ]*) ?(?:PX|XP)/i) || e.cr.match(/(?:PX|XP) ?(\d[\d ,]*)/i);
            e.cr_display = (e.cr.match(/^\d+(?:\/\d+)?/) || [''])[0];
            if (px) e.xp = Number(px[1].replace(/\D/g, ''));
            delete e.cr;
        }
        // 5.5e : « Immunités feu ; Charmé, Effrayé » mélange dégâts et états.
        if (e.immunities && !e.condition_immunities) {
            const etats = [], degats = [];
            e.immunities.split(/ ?; ?/).forEach(g => (g.split(/, ?/).every(x => ETATS.test(plat(x.replace(/\s*\(.*$/, '')))) ? etats : degats).push(g));
            if (etats.length) { e.condition_immunities = etats.join(', '); e.immunities = degats.join(' ; '); }
            if (!e.immunities) delete e.immunities;
        }
        RUBRIQUES.forEach(([k]) => { if (e[k] && !e[k].length) delete e[k]; });

        const NOMS = { name: 'le nom', type: 'le type', ac: 'la classe d’armure', hp: 'les points de vie', speed: 'la vitesse', abilities: 'les caractéristiques', cr_display: 'le facteur de puissance', actions: 'les actions' };
        const manque = Object.keys(NOMS).filter(k => !e[k] || (k === 'abilities' && Object.keys(e[k]).length < 6)).map(k => ({ k, nom: NOMS[k] }));
        return { entree: e, manque };
    }

    // =====================================================
    /** Le contenu d'un collage, propre. */
    function duPressePapiers(donnees) {
        const html = donnees.getData('text/html');
        return nettoyer(html ? depuisHtml(html) : donnees.getData('text/plain'));
    }

    window.CollerTexte = { nettoyer, depuisHtml, duPressePapiers, lireSort, lireMonstre,
        outils: { plat, titre, pouvoir, nettoyer, SOURCE } };        // pour coller-contenu.js
})();
