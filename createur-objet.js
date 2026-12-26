// =====================================================
// createur-objet.js — créer un objet depuis la fiche, une question à la fois
//
// Chargé à la demande : « ✨ Créer un objet » du sac, « Créer de zéro » des
// attaques, ou ✎ sur un objet du sac.
//
// Tout y est (dégâts, bonus magique, pouvoirs, charges, harmonisation…), mais
// rien de compliqué n'apparaît sans qu'on ait répondu « oui » à une question
// posée en mots simples. Seul le nom est obligatoire.
//
// À la fin, l'objet se range tout seul : une arme dans les Attaques, une armure
// dans le calcul de la CA, le reste dans le sac.
// =====================================================
(function () {
    'use strict';

    const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const entier = (v) => { const n = parseInt(v, 10); return isNaN(n) ? null : n; };
    const DMG = () => (window.SRDAuto || {}).DMG_FR || {};
    const PROP = () => (window.SRDAuto || {}).PROP_FR || {};

    // --- Ce qu'on peut choisir, expliqué simplement ---
    // Les dessins : quelques traits dans un carré de 48.
    const GENRES = [
        { id: 'arme', nom: 'Une arme', aide: 'Épée, arc, hache, dague…', trait: 'M9 39l5-5M12 31l6 6M15 34L38 9l2 0 0 3L18 36' },
        { id: 'armure', nom: 'Une armure', aide: 'Cuir, mailles, plaques…', trait: 'M16 8c2 5 13 5 16 0l8 5-4 9-3-1c-1 7-1 13 1 19-7 2-14 2-20 0 2-6 2-12 1-19l-4 1-3-9z' },
        { id: 'bouclier', nom: 'Un bouclier', aide: 'Il se porte en plus de l’armure', trait: 'M9 11c10 1 12-2 15-4 4 3 7 5 15 4 1 15-4 25-15 31C13 36 8 26 9 11zM24 8c.6 11 0 22 0 33' },
        { id: 'porte', nom: 'Un bijou, un vêtement', aide: 'Anneau, amulette, cape, bottes…', trait: 'M24 19c9 0 13 6 13 12s-5 11-13 11-13-5-13-11 5-12 13-12zM18 17l-3-6 5-5 8 0 5 5-4 6' },
        { id: 'potion', nom: 'Une potion', aide: 'Se boit, puis disparaît', trait: 'M19 6l10 0M21 7c.4 5 .4 8 0 12-6 4-10 9-9 15 1 5 5 8 12 8s12-3 12-9-4-11-9-14c-.5-4-.4-8 0-12M13 31c7-3 14 3 22 0' },
        { id: 'parchemin', nom: 'Un parchemin', aide: 'Un sort écrit, à usage unique', trait: 'M13 9c8 1 17 0 24 0 3 3 0 6-2 6 1 9 0 16 0 24-8 1-16 0-23 0-3-3-1-6 2-6 0-8 1-16-1-24zM20 19l10 0M20 25l9 0' },
        { id: 'baguette', nom: 'Une baguette, un bâton', aide: 'Lance des sorts, avec des charges', trait: 'M9 41L31 17M33 6l1 6M42 14l-6 1M40 6l-5 6M29 8l3 4M40 22l-5-4' },
        { id: 'objet', nom: 'Autre chose', aide: 'Lanterne, sac, clé, trésor…', trait: 'M10 20c9-2 19-1 28 0 1 6 1 13 0 20-9 1-19 1-28 0-1-7-1-14 0-20zM17 19c0-13 14-13 14 0M10 28c9 2 19 2 28 0' }
    ];
    const DES = ['1d4', '1d6', '1d8', '1d10', '1d12', '2d6'];
    const USAGES = [
        ['melee', 'De près', 'Il faut être à côté de l’ennemi'],
        ['thrown', 'De près, et ça se lance', 'Comme une dague ou un javelot'],
        ['ranged', 'De loin', 'Comme un arc ou une arbalète']
    ];
    const PROPS = [
        ['light', 'Légère', 'on peut en tenir une dans chaque main'],
        ['finesse', 'Finesse', 'marche à la Force ou à la Dextérité, au mieux'],
        ['two-handed', 'À deux mains', 'il faut les deux mains pour frapper'],
        ['versatile', 'Polyvalente', 'une ou deux mains, plus de dégâts à deux'],
        ['heavy', 'Lourde', 'difficile à manier pour les petites créatures'],
        ['reach', 'Allonge', 'touche 1,50 m plus loin'],
        ['ammunition', 'Munitions', 'il faut des flèches, des carreaux…'],
        ['loading', 'Rechargement', 'un seul tir à la fois']
    ];
    const ARMURES = [
        ['light', 'Légère', 'CA de base + toute ta Dextérité', 11],
        ['medium', 'Intermédiaire', 'CA de base + ta Dextérité, 2 au maximum', 14],
        ['heavy', 'Lourde', 'CA fixe, la Dextérité ne compte pas', 16]
    ];
    const RARETES = [
        ['courant', 'Courant', 'petit effet amusant'], ['peu courant', 'Peu courant', 'premiers niveaux'],
        ['rare', 'Rare', 'dès le niveau 5 environ'], ['très rare', 'Très rare', 'dès le niveau 11 environ'],
        ['légendaire', 'Légendaire', 'dès le niveau 17 environ'], ['artefact', 'Artefact', 'unique au monde']
    ];
    const REPOS = [['long', 'après un repos long'], ['short', 'après un repos court'], ['dawn', 'à l’aube'], ['none', 'jamais tout seul']];
    const repos = (id) => (REPOS.find(r => r[0] === id) || REPOS[3])[1];

    let boite = null, o = null, etape = 0, avant = null, touche = false;

    const estArme = () => o.genre === 'arme';
    const estArmure = () => o.genre === 'armure' || o.genre === 'bouclier';
    const jetable = () => o.genre === 'potion' || o.genre === 'parchemin';

    function etapes() {
        const l = [['objet', 'L’objet']];
        if (estArme()) l.push(['frappe', 'Les dégâts']);
        if (estArmure()) l.push(['protege', 'La protection']);
        return l.concat([['magie', 'La magie'], ['pouvoirs', 'Ce qu’il fait'], ['details', 'Les détails']]);
    }

    // ---------- Départ : un objet neuf, ou un objet du sac à modifier ----------
    function neuf(genre) {
        return { nom: '', genre: genre || '', des: '1d8', typeDegats: 'slashing', usage: 'melee', portee: '', porteeMax: '', props: [], des2: '',
            autres: '', botte: '', crit: '', munitions: '', sorte: 'light', base: 11, force: '', bruyante: false,
            magique: false, bonus: 0, rarete: '', lien: false, lie: false, enPlus: [], resist: '',
            pouvoirs: [], reserve: false, max: '', recharge: 'dawn', rechargeDes: '',
            desc: '', note: '', qte: 1, poids: '', valeur: '', onglet: 'Général', equipe: false, epingle: false, garder: false };
    }
    function depuisSac(it) {
        const n = neuf(it.genre || 'objet');
        return Object.assign(n, {
            nom: it.name || '', magique: !!(it.rarity || it.attunement), rarete: it.rarity || '', lien: !!it.attunement, lie: !!it.attuned,
            pouvoirs: (it.abilities || []).map(p => ({ nom: p.name, texte: p.desc || '', limite: p.chargesMax != null, nb: p.chargesMax || '', reste: p.charges, recharge: p.recharge || 'none' })),
            reserve: it.chargesMax != null && it.chargesMax !== '', max: it.chargesMax || '', recharge: it.recharge || 'none', rechargeDes: it.rechargeDice || '',
            desc: it.desc || '', note: it.notes || '', qte: entier(it.qty) || 1, poids: it.weight === '-' ? '' : (it.weight || ''),
            valeur: it.value || '', onglet: it.category || 'Général', equipe: !!it.equipped, epingle: !!it.pinned
        });
    }

    const cleDe = (table, v) => Object.keys(table).find(k => table[k] === String(v || '').trim().toLowerCase());
    /** Une arme de la fiche. Ce que les étapes ne savent pas montrer n'est pas
     *  perdu : à l'enregistrement, seul ce qui a changé remplace l'ancien. */
    function depuisArme(a) {
        const props = [], autres = [];
        String(a.props || '').split(',').map(s => s.trim()).filter(Boolean).forEach(s => {
            const k = cleDe(PROP(), s);
            if (k === 'thrown' && (!a.wtype || a.wtype === 'thrown')) a = Object.assign({}, a, { wtype: 'thrown' });
            else if (PROPS.some(p => p[0] === k)) props.push(k);
            else autres.push(s);
        });
        if (a.dmg2 && !props.includes('versatile')) props.push('versatile');
        const portee = String(a.range || '').match(/(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+(?:[.,]\d+)?))?/) || [];
        const touche = String(a.hitExtra || '').trim(), degats = String(a.dmgExtra || '').trim();
        const simple = touche === degats && /^(\+?[0-3])?$/.test(touche);
        const enPlus = (a.damages && a.damages.length ? a.damages : a.bonusDmg ? [{ dice: a.bonusDmg, type: a.bonusDmgType }] : [])
            .filter(d => d && d.dice).map(d => ({ dice: d.dice, type: cleDe(DMG(), d.type) || d.type || '' }));
        const rare = RARETES.find(r => r[0] === String(a.rarity || '').trim().toLowerCase());
        return Object.assign(depuisSac(a), {
            genre: 'arme', des: a.dmg || '', des2: a.dmg2 || '', typeDegats: cleDe(DMG(), a.dmgType) || a.dmgType || '',
            usage: window.Calcul.typeArme(a), portee: portee[1] || '', porteeMax: portee[2] || '', props, autres: autres.join(', '),
            botte: (a.masteries || [])[0] || '', crit: a.crit && a.crit !== 20 ? a.crit : '', munitions: a.ammoMax != null ? a.ammoMax : (a.ammo != null ? a.ammo : ''),
            // null : un bonus inhabituel (toucher et dégâts différents), affiché tel quel.
            bonus: simple ? (entier(touche) || 0) : null, bonusTexte: `${touche || '+0'} pour toucher, ${degats || '+0'} aux dégâts`,
            magique: !!(a.rarity || a.reqAttune || touche || degats || enPlus.length), rarete: rare ? rare[0] : (a.rarity || ''),
            lien: !!a.reqAttune, lie: !!a.isAttuned, enPlus, qte: 1
        });
    }

    // ---------- Petites pièces d'écran ----------
    const carte = (champ, val, titre, aide, dessin) => `<button type="button" class="bb-carte crea-carte${o[champ] === val ? ' is-on' : ''}" data-choix="${champ}" data-val="${esc(val)}" aria-pressed="${o[champ] === val}">
        ${dessin ? `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${dessin}"/></svg>` : ''}<span><b>${esc(titre)}</b>${aide ? `<i>${esc(aide)}</i>` : ''}</span></button>`;
    const question = (titre, aide, corps) => `<section class="crea-q"><h3>${titre}</h3>${aide ? `<p class="crea-aide">${aide}</p>` : ''}${corps}</section>`;
    const ouiNon = (champ, titre, aide, suite) => `<section class="crea-q"><label class="crea-oui"><input type="checkbox" data-champ="${champ}" data-refaire="1"${o[champ] ? ' checked' : ''}>
        <span><b>${titre}</b>${aide ? `<i>${aide}</i>` : ''}</span></label>${o[champ] && suite ? `<div class="crea-suite">${suite()}</div>` : ''}</section>`;
    const texte = (champ, etiquette, ph, extra) => `<label class="crea-champ"><span>${etiquette}</span><input type="text" data-champ="${champ}" value="${esc(o[champ])}" placeholder="${esc(ph || '')}" autocomplete="off" ${extra || ''}></label>`;
    const nombre = (champ, etiquette, ph, extra) => `<label class="crea-champ crea-court"><span>${etiquette}</span><input type="number" min="0" data-champ="${champ}" value="${esc(o[champ])}" placeholder="${esc(ph || '')}" ${extra || ''}></label>`;
    const liste = (attr, val, opts) => `<select ${attr}>${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    const typesDegats = (actuel) => (actuel === undefined || DMG()[actuel] ? [] : [[actuel, actuel || '—']]).concat(Object.entries(DMG()));

    // ---------- Les étapes ----------
    const ECRANS = {
        objet() {
            const choix = avant ? GENRES.filter(g => !['arme', 'armure', 'bouclier'].includes(g.id)) : GENRES;
            return question('Comment s’appelle-t-il ?', '', `<input type="text" class="crea-nom" data-champ="nom" value="${esc(o.nom)}" placeholder="Lame de l’aube, Cape du corbeau…" autocomplete="off" aria-label="Nom de l’objet">`)
                + (avant && estArme() ? '' : question('C’est quoi ?', 'Les questions suivantes s’adaptent à ton choix.', `<div class="crea-cartes">${choix.map(g => carte('genre', g.id, g.nom, g.aide, g.trait)).join('')}</div>`));
        },
        frappe() {
            const perso = !DES.includes(o.des);
            const bottes = (window.SheetApi && window.SheetApi.bottes) ? window.SheetApi.bottes() : [];
            return question('Combien de dégâts ?', 'Le dé lancé quand tu touches. Une dague fait 1d4, une épée longue 1d8, une grande épée 2d6. Ta Force ou ta Dextérité s’ajoute toute seule.',
                    `<div class="crea-des">${DES.map(d => carte('des', d, d)).join('')}<label class="crea-champ crea-court"><span>ou autre</span><input type="text" data-champ="des" value="${perso ? esc(o.des) : ''}" placeholder="3d4" autocomplete="off"></label></div>`)
                + question('Quel genre de blessure ?', 'Une lame tranche, une pointe perfore, un marteau est contondant.', liste('data-champ="typeDegats" aria-label="Type de dégâts"', o.typeDegats, typesDegats(o.typeDegats)))
                + question('On s’en sert comment ?', '', `<div class="crea-cartes crea-trois">${USAGES.map(u => carte('usage', ...u)).join('')}</div>`
                    + (o.usage !== 'melee' ? `<div class="crea-ligne">${nombre('portee', 'Portée normale (m)', o.usage === 'ranged' ? '24' : '6')}${nombre('porteeMax', 'Portée maximale (m)', o.usage === 'ranged' ? '96' : '18')}</div><p class="crea-aide">Au-delà de la portée normale, on tire avec un désavantage.</p>` : ''))
                + question('A-t-elle des particularités ?', 'Coche ce qui lui va, ou rien du tout.', `<div class="crea-coches">${PROPS.map(([id, nom, aide]) =>
                    `<label><input type="checkbox" data-prop="${id}"${o.props.includes(id) ? ' checked' : ''}><span><b>${nom}</b> : ${aide}</span></label>`).join('')}</div>`
                    + `<div class="crea-ligne">${o.props.includes('versatile') ? texte('des2', 'Dégâts à deux mains', '1d10') : ''}${texte('autres', 'Autre chose ?', 'vorpale, en argent…')}</div>`)
                + (bottes.length ? question('Sa botte d’arme', 'En 5.5e, un effet en plus pour les personnages qui savent s’en servir.',
                    liste('data-champ="botte" aria-label="Botte d’arme"', o.botte, [['', 'Aucune']].concat(bottes.map(b => [b.id, `${b.nom} : ${b.effet}`])))) : '');
        },
        protege() {
            if (o.genre === 'bouclier') return question('Combien de CA donne-t-il ?', 'La CA (classe d’armure), c’est le score à atteindre pour te toucher. Un bouclier normal donne 2.', nombre('base', 'Bonus de CA', '2'));
            return question('Quelle sorte d’armure ?', 'La CA (classe d’armure), c’est le score à atteindre pour te toucher.', `<div class="crea-cartes crea-trois">${ARMURES.map(a => carte('sorte', a[0], a[1], a[2])).join('')}</div>`)
                + question('Sa CA de base', 'Repères : cuir 11, chemise de mailles 13, cotte de mailles 16, harnois 18.', nombre('base', 'CA', '11'))
                + ouiNon('bruyante', 'Elle est bruyante', 'Désavantage aux jets de Discrétion.')
                + question('Faut-il être costaud ?', 'Certaines armures lourdes ralentissent les personnages trop faibles. Vide : pas de minimum.', nombre('force', 'Force minimale', 'aucune'));
        },
        magie() {
            const bonus = estArme() ? 'S’ajoute au jet pour toucher et aux dégâts.' : 'S’ajoute à ta CA.';
            return ouiNon('magique', 'C’est un objet magique', 'Sinon, passe à la suite.', () =>
                (estArme() || estArmure() ? question('Un bonus magique ?', o.bonus === null ? `Pour l’instant : ${esc(o.bonusTexte)}. Choisis une case pour le remplacer.` : bonus, `<div class="crea-des">${[0, 1, 2, 3].map(n => carte('bonus', n, n ? '+' + n : 'Aucun')).join('')}</div>`) : '')
                + (estArme() ? question('Des dégâts en plus ?', 'Une lame enflammée ajoute par exemple 1d6 de feu à chaque coup.', lignesDegats()) : '')
                + question('Est-il difficile à trouver ?', 'C’est sa rareté. Elle ne change aucun calcul.', `<div class="crea-cartes crea-trois">${RARETES.map(r => carte('rarete', ...r)).join('')}</div>`)
                + ouiNon('lien', 'Il faut s’y lier pour qu’il marche', 'C’est l’harmonisation : un repos court passé avec l’objet, et trois objets liés au maximum.', () =>
                    `<label class="crea-oui"><input type="checkbox" data-champ="lie"${o.lie ? ' checked' : ''}><span>Je suis déjà lié à cet objet</span></label>`)
                + (estArmure() ? question('Protège-t-il d’un type de dégâts ?', 'Une résistance divise ces dégâts par deux. Sépare par des virgules.', texte('resist', 'Résistances', 'feu, froid')) : ''));
        },
        pouvoirs() {
            return question(jetable() ? 'Que se passe-t-il quand on l’utilise ?' : 'A-t-il des pouvoirs ?',
                    jetable() ? 'Écris l’effet comme tu le lirais à la table.' : 'Un pouvoir, c’est quelque chose qu’on déclenche : voler, lancer une boule de feu… Tu peux en mettre plusieurs, ou aucun.',
                    jetable() ? `<textarea rows="4" data-champ="desc" placeholder="Tu récupères 2d4+2 points de vie." aria-label="Effet">${esc(o.desc)}</textarea>`
                        : o.pouvoirs.map(unPouvoir).join('') + `<button type="button" class="bb-btn crea-ajout" data-acte="pouvoir">Ajouter un pouvoir</button>`)
                + (jetable() ? '' : ouiNon('reserve', 'Il a une réserve de charges', 'Comme une batterie : chaque usage en dépense. Souvent le cas des baguettes et des bâtons.', () =>
                    `<div class="crea-ligne">${nombre('max', 'Charges au maximum', '7')}<label class="crea-champ"><span>Elles reviennent</span>${liste('data-champ="recharge"', o.recharge, REPOS)}</label>${texte('rechargeDes', 'Combien ? (vide : toutes)', '1d6+1')}</div>`));
        },
        details() {
            const onglets = (window.SheetApi && window.SheetApi.onglets) ? window.SheetApi.onglets(estArme() ? 'attaques' : 'sac') : ['Général'];
            return `<p class="crea-aide">Tout est facultatif ici. Tu peux terminer tout de suite.</p>`
                + (jetable() ? '' : question('À quoi ressemble-t-il ?', 'Son histoire, son aspect, ou un effet permanent.', `<textarea rows="4" data-champ="desc" aria-label="Description" placeholder="Une lame claire, tiède au toucher…">${esc(o.desc)}</textarea>`))
                + (estArmure() ? ouiNon('equipe', 'Je la porte maintenant', 'Ta CA sera calculée avec.')
                    : `<div class="crea-ligne">${estArme() ? '' : nombre('qte', 'Quantité', '1') + texte('poids', 'Poids (kg)', '1') + texte('valeur', 'Valeur', '50 po')}
                        <label class="crea-champ"><span>Onglet de la fiche</span>${liste('data-champ="onglet"', o.onglet, [...new Set(['Général', ...onglets, o.onglet])].map(x => [x, x]))}</label>${texte('note', 'Note courte', 'offerte par le roi')}</div>
                        ${ouiNon('equipe', estArme() ? 'Je l’ai en main' : 'Je le porte sur moi', '')}${ouiNon('epingle', 'Toujours l’afficher en haut de la liste', '')}`)
                + (estArme() ? `<details class="crea-rare"><summary>Réglages rares</summary><div class="crea-ligne">${nombre('crit', 'Coup critique à partir de', '20')}${nombre('munitions', 'Munitions', '20')}</div>
                    <p class="crea-aide">Jet de sauvegarde, maîtrise, caractéristique imposée, munitions prises dans le sac : c’est dans le formulaire complet.</p>
                    <button type="button" class="bb-lien" data-acte="complet">Enregistrer et ouvrir le formulaire complet</button></details>` : '')
                + (avant ? '' : ouiNon('garder', 'Le garder aussi dans « Mon contenu »', 'Pour le redonner à un autre personnage, ou le partager.'));
        }
    };
    function lignesDegats() {
        return o.enPlus.map((d, i) => `<div class="crea-ligne crea-degat"><label class="crea-champ crea-court"><span>Dé</span><input type="text" data-plus="${i}" data-cle="dice" value="${esc(d.dice)}" placeholder="1d6" autocomplete="off"></label>
            <label class="crea-champ"><span>Type</span>${liste(`data-plus="${i}" data-cle="type"`, d.type, typesDegats(d.type))}</label><button type="button" class="bb-lien" data-acte="retirer-degat" data-i="${i}">Retirer</button></div>`).join('')
            + `<button type="button" class="bb-btn crea-ajout" data-acte="degat">Ajouter des dégâts</button>`;
    }
    function unPouvoir(p, i) {
        return `<div class="crea-pouvoir"><div class="crea-ligne"><label class="crea-champ"><span>Nom du pouvoir</span><input type="text" data-pouvoir="${i}" data-cle="nom" value="${esc(p.nom)}" placeholder="Souffle ardent" autocomplete="off"></label>
                <button type="button" class="bb-lien" data-acte="retirer-pouvoir" data-i="${i}">Retirer</button></div>
            <label class="crea-champ"><span>Ce qu’il fait</span><textarea rows="2" data-pouvoir="${i}" data-cle="texte" placeholder="Un cône de feu de 4,50 m, 3d6 dégâts.">${esc(p.texte)}</textarea></label>
            <label class="crea-oui"><input type="checkbox" data-pouvoir="${i}" data-cle="limite" data-refaire="1"${p.limite ? ' checked' : ''}><span>On ne peut pas s’en servir autant qu’on veut</span></label>
            ${p.limite ? `<div class="crea-ligne"><label class="crea-champ crea-court"><span>Combien de fois ?</span><input type="number" min="1" data-pouvoir="${i}" data-cle="nb" value="${esc(p.nb)}" placeholder="1"></label>
                <label class="crea-champ"><span>Ça revient</span>${liste(`data-pouvoir="${i}" data-cle="recharge"`, p.recharge, REPOS)}</label></div>` : ''}</div>`;
    }

    // ---------- L'aperçu, en phrases ----------
    function degatsTexte() {
        const extras = o.magique ? o.enPlus.filter(d => d.dice) : [];
        return [`${o.des || '?'}${o.magique && o.bonus ? '+' + o.bonus : ''} ${DMG()[o.typeDegats] || o.typeDegats}`].concat(extras.map(d => `${d.dice} ${DMG()[d.type] || d.type}`)).join(' + ');
    }
    function porteeTexte() {
        if (o.usage === 'melee') return o.props.includes('reach') ? 'allonge 3 m' : '';
        const p = o.portee ? `${o.portee}${o.porteeMax ? '/' + o.porteeMax : ''} m` : '';
        return p && o.usage === 'thrown' ? 'jet ' + p : p;
    }
    function apercu() {
        const g = GENRES.find(x => x.id === o.genre), l = [];
        if (estArme()) {
            l.push('Dégâts : ' + degatsTexte());
            if (porteeTexte()) l.push('Portée : ' + porteeTexte());
            if (o.props.length || o.autres) l.push(o.props.map(p => PROP()[p] || p).concat(o.autres || []).join(', '));
        }
        if (estArmure()) l.push(o.genre === 'bouclier' ? `+${(entier(o.base) || 0) + (o.magique ? o.bonus : 0)} à la CA` : `CA ${o.base || '?'}${o.magique && o.bonus ? ' + ' + o.bonus : ''}${o.sorte === 'light' ? ' + Dex' : o.sorte === 'medium' ? ' + Dex (max 2)' : ''}`);
        if ((estArme()) && o.magique && o.bonus) l.push(`+${o.bonus} pour toucher`);
        if (o.magique && o.bonus === null) l.push(o.bonusTexte);
        if (o.reserve && o.max) l.push(`${o.max} charges, reviennent ${repos(o.recharge)}`);
        if (o.magique && o.lien) l.push('Il faut s’y lier');
        const p = o.pouvoirs.filter(x => x.nom);
        return `${g ? `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${g.trait}"/></svg>` : ''}<h3>${esc(o.nom || 'Sans nom')}</h3>
            <p class="crea-sorte">${esc([g && g.nom.replace(/^(Une?|Un) /, ''), o.magique && o.rarete].filter(Boolean).join(', '))}</p>
            ${l.map(x => `<p>${esc(x)}</p>`).join('')}${p.map(x => `<p><b>${esc(x.nom)}</b>${x.limite ? ` (${esc(x.nb || 1)} fois)` : ''}</p>`).join('')}
            ${o.desc ? `<p class="crea-desc">${esc(o.desc.length > 180 ? o.desc.slice(0, 180) + '…' : o.desc)}</p>` : ''}`;
    }
    const majApercu = () => { boite.querySelector('.crea-apercu').innerHTML = apercu(); majBoutons(); };

    // ---------- La fenêtre ----------
    function majBoutons() {
        const e = etapes(), fin = etape === e.length - 1, pret = !!o.nom.trim() && !!o.genre;
        boite.querySelector('[data-acte="retour"]').hidden = etape === 0;
        const suite = boite.querySelector('[data-acte="suite"]');
        suite.textContent = fin ? (avant ? 'Enregistrer' : 'Ajouter à la fiche') : 'Continuer';
        suite.disabled = !pret;
        const vite = boite.querySelector('[data-acte="finir"]');
        vite.hidden = fin || !pret || etape === 0 && !avant;
        boite.querySelector('.crea-manque').textContent = pret ? '' : (!o.nom.trim() ? 'Donne-lui un nom pour continuer.' : 'Choisis ce que c’est pour continuer.');
    }
    function dessiner(haut) {
        const e = etapes();
        etape = Math.min(etape, e.length - 1);
        boite.querySelector('.crea-chemin').innerHTML = e.map(([, nom], i) =>
            `<button type="button" data-etape="${i}" class="${i === etape ? 'is-cur' : i < etape ? 'is-fait' : ''}"${i === etape ? ' aria-current="step"' : ''}><span>${i < etape ? '✓' : i + 1}</span><i>${esc(nom)}</i></button>`).join('');
        const page = boite.querySelector('.crea-page'), y = page.scrollTop;
        page.innerHTML = ECRANS[e[etape][0]]();
        page.scrollTop = haut ? 0 : y;
        boite.querySelector('.crea-livre').classList.toggle('is-fin', etape === e.length - 1);
        majApercu();
    }
    function aller(i) {
        if (i > 0 && !(o.nom.trim() && o.genre)) { boite.querySelector('.crea-nom')?.focus(); return; }
        etape = i; dessiner(true);
        const t = boite.querySelector('.crea-page');
        t.focus({ preventScroll: true });
    }

    function surClic(ev) {
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.etape) { aller(+b.dataset.etape); return; }
        if (b.dataset.choix) {
            const c = b.dataset.choix, v = c === 'bonus' ? +b.dataset.val : b.dataset.val;
            o[c] = (c === 'rarete' && o[c] === v) ? '' : v;       // recliquer retire la rareté
            if (c === 'genre') { if (v === 'bouclier') o.base = 2; else if (v === 'armure' && +o.base < 5) o.base = 11; if (v === 'baguette' && !avant) { o.magique = true; o.reserve = true; } }
            if (c === 'sorte') o.base = ARMURES.find(a => a[0] === v)[3];
            touche = true; dessiner();
            boite.querySelector(`[data-choix="${c}"][data-val="${CSS.escape(b.dataset.val)}"]`)?.focus({ preventScroll: true });
            return;
        }
        const i = +b.dataset.i;
        switch (b.dataset.acte) {
            case 'fermer': fermer(); break;
            case 'retour': aller(etape - 1); break;
            case 'suite': if (etape === etapes().length - 1) finir(); else aller(etape + 1); break;
            case 'finir': finir(); break;
            case 'complet': finir(); window.SheetApi.armeComplete(avant ? avant.index : null); break;
            case 'degat': o.enPlus.push({ dice: '1d6', type: 'fire' }); dessiner(); break;
            case 'retirer-degat': o.enPlus.splice(i, 1); dessiner(); break;
            case 'pouvoir': o.pouvoirs.push({ nom: '', texte: '', limite: false, nb: 1, recharge: 'long' }); dessiner();
                [...boite.querySelectorAll('[data-pouvoir][data-cle="nom"]')].pop()?.focus(); break;
            case 'retirer-pouvoir': o.pouvoirs.splice(i, 1); dessiner(); break;
        }
    }
    function surSaisie(ev) {
        const t = ev.target, v = t.type === 'checkbox' ? t.checked : t.value;
        touche = true;
        if (t.dataset.prop) {
            o.props = v ? [...o.props, t.dataset.prop] : o.props.filter(p => p !== t.dataset.prop);
            if (t.dataset.prop === 'versatile') { dessiner(); return; }
        } else if (t.dataset.plus) o.enPlus[+t.dataset.plus][t.dataset.cle] = v;
        else if (t.dataset.pouvoir) o.pouvoirs[+t.dataset.pouvoir][t.dataset.cle] = v;
        else if (t.dataset.champ) {
            if (t.dataset.champ === 'des' && !v.trim()) return;
            o[t.dataset.champ] = v;
            if (t.dataset.champ === 'des') boite.querySelectorAll('[data-choix="des"]').forEach(b => b.classList.toggle('is-on', b.dataset.val === v));
        } else return;
        if (t.dataset.refaire) {
            const cle = t.dataset.champ ? `[data-champ="${t.dataset.champ}"]` : `[data-pouvoir="${t.dataset.pouvoir}"][data-cle="${t.dataset.cle}"]`;
            dessiner(); boite.querySelector(cle)?.focus({ preventScroll: true });
        } else majApercu();
    }

    async function fermer(sansDemander) {
        if (!sansDemander && touche) {
            const ok = await window.Dialogue.confirmer({ titre: 'Abandonner cet objet ?', message: 'Ce que tu as rempli sera perdu.', confirmer: 'Abandonner', annuler: 'Continuer' });
            if (!ok) return;
        }
        document.removeEventListener('keydown', surTouche);
        if (boite) boite.remove();
        boite = null;
    }
    function surTouche(e) {
        if (!boite || document.querySelector('.dlg-voile')) return;
        if (e.key === 'Escape') { e.preventDefault(); fermer(); }
        if (e.key === 'Enter' && e.target.matches && e.target.matches('.crea-nom') && o.nom.trim() && o.genre) aller(1);
    }

    // ---------- Ranger l'objet ----------
    const pouvoirsFiche = () => o.pouvoirs.filter(p => p.nom.trim() || p.texte.trim()).map((p) => {
        const max = p.limite ? Math.max(1, entier(p.nb) || 1) : null;
        return { name: p.nom.trim() || 'Pouvoir', desc: p.texte.trim(), chargesMax: max, charges: max == null ? null : Math.min(max, p.reste != null ? p.reste : max), recharge: p.limite ? p.recharge : 'none' };
    });
    function reserve() {
        const max = o.reserve ? entier(o.max) : null;
        if (!max) return { charges: null, chargesMax: null, recharge: 'none', rechargeDice: '' };
        const reste = avant && avant.item.charges != null ? Math.min(max, avant.item.charges) : max;
        return { charges: reste, chargesMax: max, recharge: o.recharge, rechargeDice: o.rechargeDes.trim() };
    }
    const magie = () => ({ rarete: o.magique ? o.rarete : '', lien: o.magique && o.lien, lie: o.magique && o.lien && o.lie, bonus: o.magique ? o.bonus : 0 });

    function pourSac() {
        const m = magie();
        return Object.assign({ name: o.nom.trim(), genre: o.genre, qty: Math.max(1, entier(o.qte) || 1), weight: String(o.poids).trim().replace(',', '.') || '-', category: o.onglet,
            value: o.valeur.trim(), rarity: m.rarete, attunement: m.lien, attuned: m.lie, abilities: pouvoirsFiche(),
            desc: o.desc.trim(), notes: o.note.trim(), equipped: o.equipe, pinned: o.epingle }, reserve());
    }
    function pourAttaques() {
        const m = magie(), b = m.bonus === null ? 'inchangé' : m.bonus ? '+' + m.bonus : '', mun = entier(o.munitions);
        return Object.assign({ name: o.nom.trim(), category: o.onglet, rarity: m.rarete, range: porteeTexte(), crit: Math.min(20, Math.max(2, entier(o.crit) || 20)),
            props: o.props.filter(p => p !== 'versatile' || !o.des2).concat(o.usage === 'thrown' ? ['thrown'] : []).map(p => PROP()[p] || p).concat(o.autres.trim() || []).join(', '),
            dmg: o.des.trim(), dmgType: DMG()[o.typeDegats] || o.typeDegats, dmg2: o.props.includes('versatile') ? o.des2.trim() : '',
            damages: o.magique ? o.enPlus.filter(d => d.dice.trim()).map(d => ({ dice: d.dice.trim(), type: DMG()[d.type] || d.type })) : [],
            abilities: pouvoirsFiche(), masteries: o.botte ? [o.botte] : [], notes: o.note.trim(), desc: o.desc.trim(),
            reqAttune: m.lien, isAttuned: m.lie, pinned: o.epingle, equipped: o.equipe, ammo: mun, ammoMax: mun,
            autoAbility: 'auto', wtype: o.usage, hitExtra: b, dmgExtra: b }, reserve());
    }
    function pourArmures() {
        const m = magie(), bouclier = o.genre === 'bouclier';
        return { name: o.nom.trim(), kind: bouclier ? 'shield' : o.sorte, base: entier(o.base) || (bouclier ? 2 : 10), dexMax: !bouclier && o.sorte === 'medium' ? 2 : null,
            isMagic: !!m.bonus, magic: m.bonus, strMin: bouclier ? '' : (entier(o.force) || ''), stealthDis: !bouclier && o.bruyante,
            resist: o.magique ? o.resist.split(',').map(s => s.trim()).filter(Boolean) : [], notes: o.desc.trim() };
    }
    /** L'ancienne arme, avec seulement ce qui a changé dans les étapes. */
    function armeModifiee() {
        const a = pourAttaques(), depart = avant.depart, r = Object.assign({}, avant.item);
        const change = (k) => JSON.stringify(a[k]) !== JSON.stringify(depart[k]);
        Object.keys(a).filter(change).forEach(k => { r[k] = a[k]; });
        if (change('damages')) { r.bonusDmg = ''; r.bonusDmgType = ''; }   // l'ancien format est repris dans « damages »
        return r;
    }
    /** La même chose, à la forme de « Mon contenu ». */
    function pourContenu() {
        const m = magie(), noms = { arme: 'Arme', armure: 'Armure', bouclier: 'Armure (bouclier)', porte: 'Objet merveilleux', potion: 'Potion', parchemin: 'Parchemin', baguette: 'Baguette', objet: 'Objet merveilleux' };
        const e = { name: o.nom.trim(), edition: window.SRD.getEdition(), genre: o.genre, category: estArme() ? 'weapon' : estArmure() ? 'armor' : 'adventuring-gear', cost: o.valeur.trim(),
            weight_kg: parseFloat(String(o.poids).replace(',', '.')) || null, desc: o.desc.split(/\n{2,}/).map(s => s.trim()).filter(Boolean) };
        const portee = o.portee ? { normal: +o.portee, long: +o.porteeMax || undefined } : null;
        if (estArme()) Object.assign(e, { weapon_category: 'Simple', weapon_range: o.usage === 'ranged' ? 'Ranged' : 'Melee', damage: { dice: o.des.trim(), type: o.typeDegats },
            versatile_damage: o.props.includes('versatile') ? o.des2.trim() : '', properties: o.props.concat(o.usage === 'thrown' ? ['thrown'] : [], o.autres.split(',').map(s => s.trim()).filter(Boolean)) },
            o.usage === 'ranged' && portee ? { range_m: portee } : { range_m: { normal: o.props.includes('reach') ? 3 : 1.5 } }, o.usage === 'thrown' && portee ? { throw_range_m: portee } : {}, o.botte ? { mastery: o.botte } : {});
        if (estArmure()) { const a = pourArmures(); Object.assign(e, { armor_category: { light: 'Light', medium: 'Medium', heavy: 'Heavy', shield: 'Shield' }[a.kind],
            armor_class: Object.assign({ base: a.base, dex_bonus: /light|medium/.test(a.kind) }, a.dexMax ? { max_bonus: 2 } : {}), str_minimum: a.strMin || null, stealth_disadvantage: a.stealthDis, resist: a.resist }); }
        const p = pouvoirsFiche(), r = reserve();
        if (!o.magique && !p.length && !r.chargesMax) return ['equipment', e];
        return ['magic-items', Object.assign(e, { type: noms[o.genre], rarity: m.rarete, attunement: m.lien, magic_bonus: m.bonus,
            bonus_damage: estArme() && o.magique ? o.enPlus.filter(d => d.dice.trim()) : [],
            powers: p.map(x => ({ name: x.name, text: x.desc, chargesMax: x.chargesMax, recharge: x.recharge })) },
            r.chargesMax ? { chargesMax: r.chargesMax, recharge: r.recharge, rechargeDice: r.rechargeDice } : {})];
    }

    function finir() {
        const S = window.SheetApi, nom = o.nom.trim();
        let ou;
        if (estArme()) { if (avant) S.remplacerArme(armeModifiee(), avant.index); else S.ajouterArme(pourAttaques()); ou = 'dans tes attaques'; }
        else if (estArmure()) {
            window.ArmorWidget.add([pourArmures()], { porter: o.equipe });
            ou = 'dans tes armures (clique sur ta CA pour les voir)';
            // Pouvoirs et charges se comptent dans le sac : l'armure y a aussi sa ligne.
            if (pouvoirsFiche().length || reserve().chargesMax || magie().lien) { S.sauverObjet(pourSac()); ou = 'dans tes armures et dans ton sac'; }
        } else { S.sauverObjet(pourSac(), avant ? avant.index : null); ou = 'dans ton sac'; }
        let perso = '';
        if (o.garder && !avant) {
            try { window.SRD.homebrew.save(...pourContenu()); perso = ' et dans « Mon contenu »'; }
            catch (e) { if (window.showAppToast) window.showAppToast('⚠️ Pas gardé dans « Mon contenu » : ' + e.message, 'erreur'); }
        }
        if (window.showAppToast) window.showAppToast(avant ? `« ${nom} » modifié.` : `« ${nom} » est ${ou}${perso}.`, '#3d7a3d');
        fermer(true);
    }

    /** op : { genre } pour un objet neuf ; { index, item } pour modifier un objet du sac, avec genre 'arme' pour une attaque. */
    function ouvrir(op) {
        if (boite || !window.SheetApi) return;
        op = op || {};
        avant = op.item ? { index: op.index, item: op.item } : null;
        o = !avant ? neuf(op.genre) : op.genre === 'arme' ? depuisArme(avant.item) : depuisSac(avant.item);
        if (avant && estArme()) avant.depart = pourAttaques();
        if (op.nom && !avant) o.nom = op.nom;
        etape = 0; touche = false;
        boite = document.createElement('div');
        boite.id = 'createur-objet'; boite.className = 'bb no-print';
        boite.innerHTML = `<div class="bb-cadre bb-fenetre crea-livre" role="dialog" aria-modal="true" aria-labelledby="crea-titre">
            <header class="crea-tete"><h2 class="bb-titre" id="crea-titre">${avant ? (estArme() ? 'Modifier l’arme' : 'Modifier l’objet') : 'Créer un objet'}</h2><nav class="crea-chemin" aria-label="Étapes"></nav></header>
            <div class="crea-page" tabindex="-1"></div>
            <aside class="crea-apercu" aria-label="Aperçu"></aside>
            <footer class="crea-pied"><button type="button" class="bb-lien" data-acte="fermer">Annuler</button><span class="crea-manque" aria-live="polite"></span>
                <button type="button" class="bb-lien" data-acte="finir" hidden>Terminer maintenant</button>
                <button type="button" class="bb-btn" data-acte="retour" hidden>Retour</button><button type="button" class="bb-btn bb-btn-plein" data-acte="suite">Continuer</button></footer></div>`;
        document.body.appendChild(boite);
        boite.addEventListener('click', surClic);
        boite.addEventListener('input', surSaisie);
        document.addEventListener('keydown', surTouche);
        dessiner(true);
        boite.querySelector('.crea-nom').focus({ preventScroll: true });
    }

    window.CreateurObjet = { ouvrir };
})();
