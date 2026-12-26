// =====================================================
// homebrew.js — Éditeur de contenu personnel.
//
// Le site ne livre ni classes, ni races, ni historiques, ni dons, ni sorts :
// chacun apporte ici ce qu'il possède, à la main ou en important un fichier. Ce contenu vit dans le navigateur et le compte du
// joueur — jamais dans data/.
//
// Tout ce qui est créable ici prend EXACTEMENT la forme des données du SRD.
// L'intégration est faite une fois pour toutes dans srd-data.js : la page
// Règles, la loupe, l'autocomplétion et l'assistant de création traitent une
// entrée perso comme une entrée de plus.
//
// Écran #homebrew-screen, ouvert depuis la page Règles (« Mon contenu ») : à gauche les
// rubriques, à droite la liste d'une rubrique OU son formulaire, jamais les deux.
// Il reprend l'habillage des règles (style-regles.css).
// =====================================================
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const esc = (s) => window.SRD.esc(s);
    const HB = () => window.SRD.homebrew;

    let built = false;
    let currentType = 'classes';
    let editing = null;          // { type, entry, isNew }
    let lastScreen = 'rules-screen';
    let retour = false;          // venu du « + » d'une rubrique des règles

    const ABILITIES = [['str', 'Force'], ['dex', 'Dextérité'], ['con', 'Constitution'],
                       ['int', 'Intelligence'], ['wis', 'Sagesse'], ['cha', 'Charisme']];
    const SKILLS = ['Acrobaties', 'Arcanes', 'Athlétisme', 'Discrétion', 'Dressage', 'Escamotage',
                    'Histoire', 'Intimidation', 'Intuition', 'Investigation', 'Médecine', 'Nature',
                    'Perception', 'Persuasion', 'Religion', 'Représentation', 'Survie', 'Tromperie'];
    const SCHOOLS = ['Abjuration', 'Divination', 'Enchantement', 'Évocation', 'Illusion',
                     'Invocation', 'Nécromancie', 'Transmutation'];
    const CASTER_TYPES = [
        ['none', 'Aucun'], ['full', 'Complet (magicien, clerc…)'],
        ['half', 'Demi-lanceur (paladin, rôdeur)'], ['third', 'Tiers-lanceur'],
        ['pact', 'Magie de pacte (occultiste)']
    ];
    // Emplacements de sorts d'un lanceur complet : une ligne par niveau, un chiffre
    // par rang de sort. Les autres types de lanceurs s'en déduisent.
    const EMPLACEMENTS = ['2', '3', '42', '43', '432', '433', '4331', '4332', '43331', '43332',
        '433321', '433321', '4333211', '4333211', '43332111', '43332111', '433321111', '433331111', '433332111', '433332211'];
    function tableEmplacements(caster) {
        if (!['full', 'half', 'pact'].includes(caster)) return null;
        const demi = (lv) => Math.floor((lv + 1) / 2);
        return Array.from({ length: 20 }, (_, i) => {
            const lv = i + 1;
            if (caster === 'pact') {
                return { level: lv, class_specific: {
                    spell_slots_count: lv < 2 ? 1 : lv < 11 ? 2 : lv < 17 ? 3 : 4, slot_level: Math.min(5, demi(lv)) } };
            }
            // Un demi-lanceur n'a pas de sorts au niveau 1 en 2014 ; il en a en 2024.
            const sans = caster === 'half' && lv === 1 && window.SRD.getEdition() === '2014';
            const ligne = sans ? '' : EMPLACEMENTS[(caster === 'half' ? demi(lv) : lv) - 1];
            return { level: lv, spell_slots: Object.fromEntries([...ligne].map((n, r) => [r + 1, Number(n)])) };
        });
    }

    // =====================================================
    // Schémas de formulaire — un par type, dans l'ordre d'affichage.
    // t : text · num · check · select · tags · paras · line · named · abil
    // =====================================================
    const SCHEMAS = {
        spells: [
            { k: 'level', t: 'select', label: 'Niveau', num: true, opts: [[0, 'Sort mineur (0)'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7'], [8, '8'], [9, '9']], def: 1 },
            { k: 'school', t: 'select', label: 'École', opts: SCHOOLS.map(s => [s, s]), free: true },
            { k: 'casting_time', t: 'text', label: 'Temps d’incantation', ph: '1 action' },
            { k: 'range', t: 'text', label: 'Portée', ph: '18 mètres' },
            { k: 'components', t: 'compo', label: 'Composantes', ph: 'une pincée de soufre' },
            { k: 'duration', t: 'text', label: 'Durée', ph: 'Instantanée' },
            { k: 'ritual', t: 'check', label: 'Rituel' },
            { k: 'concentration', t: 'check', label: 'Concentration' },
            { k: 'classes', t: 'tags', label: 'Classes', ph: 'Magicien, Ensorceleur' },
            { k: 'desc', t: 'paras', label: 'Description', rows: 6 },
            { k: 'higher_levels', t: 'line', label: 'À plus haut niveau' }
        ],
        monsters: [
            { k: 'size', t: 'text', label: 'Taille', ph: 'Créature de taille M' },
            { k: 'type', t: 'text', label: 'Type', ph: 'humanoïde (gobelinoïde)' },
            { k: 'alignment', t: 'text', label: 'Alignement' },
            { k: 'ac', t: 'text', label: 'Classe d’armure', ph: '15' },
            { k: 'ac_desc', t: 'text', label: 'Détail de la CA', ph: 'armure de cuir, bouclier' },
            { k: 'hp', t: 'text', label: 'Points de vie', ph: '7' },
            { k: 'hp_roll', t: 'text', label: 'Dés de vie', ph: '2d6' },
            { k: 'speed', t: 'text', label: 'Vitesse', ph: '9 m' },
            { k: 'initiative', t: 'text', label: 'Initiative (5.5e)', ph: '+2 (12)' },
            { k: 'abilities', t: 'abil', label: 'Caractéristiques' },
            { k: 'saves', t: 'text', label: 'Jets de sauvegarde' },
            { k: 'skills', t: 'text', label: 'Compétences', ph: 'Discrétion +6' },
            { k: 'vulnerabilities', t: 'text', label: 'Vulnérabilités' },
            { k: 'resistances', t: 'text', label: 'Résistances' },
            { k: 'immunities', t: 'text', label: 'Immunités' },
            { k: 'condition_immunities', t: 'text', label: 'Immunités (états)' },
            { k: 'gear', t: 'text', label: 'Équipement (5.5e)' },
            { k: 'senses', t: 'text', label: 'Sens', ph: 'vision dans le noir 18 m, Perception passive 9' },
            { k: 'languages', t: 'text', label: 'Langues' },
            { k: 'cr_display', t: 'text', label: 'Facteur de puissance', ph: '1/4' },
            { k: 'xp', t: 'num', label: 'Points d’expérience' },
            { k: 'traits', t: 'named', label: 'Traits' },
            { k: 'actions', t: 'named', label: 'Actions' },
            { k: 'bonus_actions', t: 'named', label: 'Actions bonus' },
            { k: 'reactions', t: 'named', label: 'Réactions' },
            { k: 'legendary_intro', t: 'line', label: 'Actions légendaires : la règle' },
            { k: 'legendary_actions', t: 'named', label: 'Actions légendaires' },
            { k: 'desc', t: 'paras', label: 'Description' }
        ],
        'magic-items': [
            { k: 'type', t: 'text', label: 'Type', ph: 'Arme (épée longue)' },
            { k: 'rarity', t: 'text', label: 'Rareté', ph: 'rare' },
            { k: 'attunement', t: 'check', label: 'Harmonisation requise' },
            { k: 'attunement_note', t: 'text', label: 'Précision sur l’harmonisation', ph: '(par un magicien)' },
            { k: 'desc', t: 'paras', label: 'Description', rows: 6 }
        ],
        equipment: [
            { k: 'category', t: 'select', label: 'Genre', def: 'adventuring-gear',
              opts: [['adventuring-gear', 'Objet'], ['weapon', 'Arme'], ['armor', 'Armure ou bouclier'],
                     ['tools', 'Outil'], ['mounts-and-vehicles', 'Monture ou véhicule']] },
            // `si` : le champ ne s'affiche que pour ce genre.
            { k: 'armor_category', si: 'armor', t: 'select', label: 'Type d’armure', def: 'Light',
              opts: [['Light', 'Légère (CA + Dex)'], ['Medium', 'Intermédiaire (CA + Dex, max 2)'],
                     ['Heavy', 'Lourde (CA fixe)'], ['Shield', 'Bouclier (bonus de CA)']] },
            { k: 'ac_base', si: 'armor', t: 'num', label: 'CA de base (ou bonus du bouclier)', ph: '14' },
            { k: 'str_minimum', si: 'armor', t: 'num', label: 'Force minimale', ph: 'aucune' },
            { k: 'stealth_disadvantage', si: 'armor', t: 'check', label: 'Désavantage en Discrétion' },
            { k: 'weapon_category', si: 'weapon', t: 'select', label: 'Maîtrise', def: 'Simple',
              opts: [['Simple', 'Arme courante'], ['Martial', 'Arme de guerre']] },
            { k: 'weapon_range', si: 'weapon', t: 'select', label: 'Usage', def: 'Melee',
              opts: [['Melee', 'Corps à corps'], ['Ranged', 'À distance']] },
            { k: 'cost', t: 'text', label: 'Prix', ph: '15 po' },
            { k: 'weight_kg', t: 'num', label: 'Poids (kg)', step: '0.1' },
            { k: 'damage_dice', si: 'weapon', t: 'text', label: 'Dégâts', ph: '1d8' },
            { k: 'damage_type', si: 'weapon', t: 'text', label: 'Type de dégâts', ph: 'tranchants' },
            { k: 'versatile_damage', si: 'weapon', t: 'text', label: 'Polyvalente', ph: '1d10' },
            { k: 'properties', si: 'weapon', t: 'tags', label: 'Propriétés', ph: 'légère, finesse, lancer' },
            { k: 'range_normal', si: 'weapon', t: 'num', label: 'Portée normale (m)', step: '0.5', ph: '6' },
            { k: 'range_long', si: 'weapon', t: 'num', label: 'Portée longue (m)', step: '0.5', ph: '18' },
            { k: 'mastery', si: 'weapon', t: 'select', label: 'Botte (5.5e)', def: '',
              opts: [['', '—'], ['coup_double', 'Coup double'], ['ecorchure', 'Écorchure'], ['enchainement', 'Enchaînement'],
                     ['ouverture', 'Ouverture'], ['poussee', 'Poussée'], ['ralentissement', 'Ralentissement'],
                     ['renversement', 'Renversement'], ['sape', 'Sape']] },
            { k: 'desc', t: 'paras', label: 'Description' }
        ],
        conditions: [
            { k: 'desc', t: 'paras', label: 'Description', rows: 6 }
        ],
        backgrounds: [
            { k: 'skills', t: 'tags', label: 'Compétences', ph: 'Histoire, Intuition' },
            { k: 'tools', t: 'text', label: 'Outils' },
            { k: 'languages', t: 'text', label: 'Langues' },
            { k: 'equipment_text', t: 'text', label: 'Équipement' },
            { k: 'desc', t: 'paras', label: 'Description', rows: 6 }
        ],
        feats: [
            { k: 'prerequisite', t: 'text', label: 'Prérequis' },
            { k: 'desc', t: 'paras', label: 'Description', rows: 6 }
        ],
        races: [
            { k: 'ability_bonuses', t: 'abil', label: 'Bonus de caractéristiques', bonus: true },
            { k: 'speed', t: 'text', label: 'Vitesse', ph: '9 m' },
            { k: 'size', t: 'text', label: 'Taille', ph: 'Moyenne' },
            { k: 'languages', t: 'text', label: 'Langues', ph: 'commun et une langue au choix' },
            { k: 'desc', t: 'paras', label: 'Description' },
            { k: 'traits', t: 'named', label: 'Traits' }
        ],
        subraces: [
            { k: 'parent', t: 'parent', label: 'Race parente', of: 'races' },
            { k: 'ability_bonuses', t: 'abil', label: 'Bonus de caractéristiques', bonus: true },
            { k: 'desc', t: 'paras', label: 'Description' },
            { k: 'traits', t: 'named', label: 'Traits' }
        ],
        classes: [
            { k: 'hit_die', t: 'select', label: 'Dé de vie', num: true, opts: [[6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12']], def: 8 },
            { k: 'saves', t: 'saves', label: 'Jets de sauvegarde' },
            { k: 'armor', t: 'text', label: 'Maîtrise des armures', ph: 'armures légères, boucliers' },
            { k: 'weapons', t: 'text', label: 'Maîtrise des armes', ph: 'armes courantes' },
            { k: 'tools', t: 'text', label: 'Maîtrise des outils', ph: 'aucun' },
            { k: 'skill_choose', t: 'num', label: 'Compétences au choix', ph: '2', min: 0, max: 6 },
            { k: 'skill_from', t: 'skills', label: 'Parmi' },
            { k: 'equipment_items', t: 'lines', label: 'Équipement de départ', ph: 'Une ligne par choix' },
            { k: 'caster', t: 'select', label: 'Lanceur de sorts', opts: CASTER_TYPES, def: 'none' },
            { k: 'cast_ability', t: 'select', label: 'Caractéristique d’incantation',
              opts: [['', '—']].concat(ABILITIES.map(a => [a[1], a[1]])) },
            { k: 'desc', t: 'paras', label: 'Description' },
            { k: 'features', t: 'named', label: 'Aptitudes de classe', level: true },
            { k: 'levels', t: 'levels', label: 'Table de progression' }
        ],
        subclasses: [
            { k: 'parent', t: 'parent', label: 'Classe parente', of: 'classes' },
            { k: 'desc', t: 'paras', label: 'Description' },
            { k: 'features', t: 'named', label: 'Aptitudes', level: true }
        ]
    };

    // =====================================================
    // Écran
    // =====================================================
    function build() {
        if (built) return;
        built = true;
        const scr = document.createElement('div');
        scr.id = 'homebrew-screen';
        scr.className = 'screen-view hidden';
        scr.innerHTML = `<div class="bb rg" id="hb">
            <header class="rg-haut">
                <button id="hb-back" class="bb-lien" type="button">← Retour</button>
                <div class="rg-outils">
                    <button id="hb-export" class="bb-lien" type="button" title="Choisir des créations et en faire un fichier à partager">Exporter un pack</button>
                    <button id="hb-import" class="bb-btn" type="button" title="Ouvrir le fichier d’un ami">Importer un pack</button>
                </div>
            </header>
            <h1 class="rg-titre">Mon contenu</h1>
            <div class="rg-rayons">
                <nav id="hb-types" aria-label="Rubriques"></nav>
                <section>
                    <div id="hb-liste">
                        <div class="rg-tete"><h2 class="rg-titre" id="hb-rubrique"></h2>
                            <div class="rg-actions">
                                <button id="hb-new" class="bb-btn bb-btn-plein" type="button"></button>
                                <button id="hb-coller" class="bb-lien" type="button">Coller un texte</button>
                                <button id="hb-dup" class="bb-lien" type="button">Partir d’un modèle</button>
                            </div>
                        </div>
                        <div id="hb-entries"></div>
                    </div>
                    <article id="hb-editor" class="hb-editor" hidden></article>
                </section>
            </div>
            <footer class="rg-pied">Ce contenu reste dans ton navigateur et ton compte. Il n’est ni publié ni distribué par le site :
                n’y recopie que ce que tu as le droit d’utiliser à ta table.</footer>
        </div>`;
        document.body.appendChild(scr);

        $('hb-types').addEventListener('click', (e) => {
            const b = e.target.closest('[data-type]'); if (!b) return;
            e.preventDefault();
            retour = false;
            openType(b.dataset.type);
        });
        // D'un formulaire, « Retour » rend la liste ; de la liste, il rend l'écran d'avant.
        $('hb-back').addEventListener('click', () => { if ($('hb-editor').hidden || retour) window.navTo(lastScreen); else openType(currentType); });
        $('hb-new').addEventListener('click', () => startNew());
        $('hb-dup').addEventListener('click', () => openDuplicate());
        $('hb-coller').addEventListener('click', () => ouvrirCollage());
        // Tout ce qu'on colle dans un formulaire est nettoyé au passage.
        $('hb-editor').addEventListener('paste', collerPropre);
        $('hb-export').addEventListener('click', () => window.Packs.exporter());
        $('hb-import').addEventListener('click', () => window.Packs.choisir());
        document.addEventListener('srd-homebrew-change', renderList);      // un pack importé, une autre fenêtre…
        $('hb-entries').addEventListener('click', onListClick);
    }

    /** Montre la liste de la rubrique, ou son formulaire. */
    function montrer(formulaire) {
        $('hb-liste').hidden = formulaire;
        $('hb-editor').hidden = !formulaire;
        window.scrollTo(0, 0);
    }
    const PLURIEL = { classes: 'Classes', subclasses: 'Sous-classes', races: 'Races', subraces: 'Sous-races', backgrounds: 'Historiques', feats: 'Dons',
        spells: 'Sorts', 'magic-items': 'Objets magiques', equipment: 'Équipement', monsters: 'Monstres', conditions: 'États' };
    const UN = { classes: 'une classe', subclasses: 'une sous-classe', races: 'une race', subraces: 'une sous-race', backgrounds: 'un historique', feats: 'un don',
        spells: 'un sort', 'magic-items': 'un objet magique', equipment: 'un objet', monsters: 'un monstre', conditions: 'un état' };
    // Ce que le site livre déjà : on peut en partir pour faire une variante.
    const MODELES = ['monsters', 'magic-items', 'equipment', 'conditions'];

    function openType(type) {
        currentType = type;
        editing = null;
        $('hb-editor').innerHTML = '';
        $('hb-rubrique').textContent = PLURIEL[type];
        $('hb-new').textContent = 'Créer ' + UN[type];
        $('hb-coller').hidden = !LECTURES[type];
        $('hb-dup').hidden = !MODELES.includes(type);
        renderList();
        montrer(false);
    }

    function renderList() {
        $('hb-types').innerHTML = HB().TYPES.map(t => `<div class="rg-rayon${t.id === currentType ? ' is-on' : ''}"><a href="#" data-type="${t.id}"${t.id === currentType ? ' aria-current="page"' : ''}>${window.Icones.svg(t.id)}${PLURIEL[t.id]}<span>${HB().list(t.id).length || ''}</span></a></div>`).join('');
        const on = $('hb-types').querySelector('.is-on');
        $('hb-types').scrollLeft = on.offsetLeft - 60;           // sur téléphone, les rubriques défilent de côté
        const list = HB().list(currentType);
        $('hb-entries').innerHTML = list.length ? `<ul class="rg-livres hb-lignes">${list.slice().sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(e =>
            `<li><button type="button" data-act="edit" data-id="${esc(e.id)}" title="Modifier">${window.Icones.svg(currentType)}<strong>${esc(e.name)}</strong><span>${esc([HB().subtitle(currentType, e), ED_COURT[e.edition || '']].filter(Boolean).join(', '))}</span></button>
                <button type="button" class="bb-lien" data-act="del" data-id="${esc(e.id)}" aria-label="Supprimer ${esc(e.name)}">Supprimer</button></li>`).join('')}</ul>`
            : `<p class="hb-rien">Rien ici pour l’instant. Crée ${UN[currentType]}, colle un texte que tu as déjà, ou importe le pack d’un ami.</p>`;
    }

    function onListClick(e) {
        const b = e.target.closest('[data-act]'); if (!b) return;
        const entry = HB().get(currentType, b.dataset.id);
        if (!entry) return;
        if (b.dataset.act === 'edit') { openEditor(currentType, entry, false); return; }
        const type = currentType;
        const index = HB().indexOf(type, entry.id);
        HB().remove(type, entry.id);
        renderList();
        const undo = () => { HB().restore(type, entry, index); renderList(); };
        if (window.showUndoToast) window.showUndoToast(`« ${entry.name} » supprimé.`, undo);
        else if (window.showAppToast) window.showAppToast(`« ${entry.name} » supprimé.`, '#8a6320');
    }

    // Les règles changent d'une édition à l'autre : chaque création dit pour laquelle elle vaut.
    const ED_COURT = { '2014': '5e', '2024': '5.5e', '': '5e et 5.5e' };
    const ED_CHOIX = [['2014', '5e (2014)'], ['2024', '5.5e (2024)'], ['', 'Les deux']];
    function champEdition(entry, isNew) {
        const cur = entry.edition != null ? entry.edition : isNew ? window.SRD.getEdition() : '';
        return `<div class="hb-field hb-large"><span class="hb-lbl">Pour quelles règles ?</span><div class="hb-chips" role="radiogroup" aria-label="Édition des règles">`
            + ED_CHOIX.map(([v, nom]) => `<label class="hb-chip"><input type="radio" name="hb-edition" value="${v}"${v === cur ? ' checked' : ''}> ${nom}</label>`).join('') + '</div></div>';
    }

    function startNew() {
        openEditor(currentType, { name: '' }, true);
    }

    // =====================================================
    // Formulaire
    // =====================================================
    function openEditor(type, entry, isNew) {
        editing = { type, entry: JSON.parse(JSON.stringify(entry)), isNew };
        // Une classe est rangée comme dans le SRD (proficiencies{}, equipment{},
        // spellcasting{}) ; le formulaire, lui, travaille à plat. Sans cette
        // remise à plat, rouvrir une classe pour la modifier reviendrait à vider
        // ses maîtrises et son équipement à l'enregistrement suivant.
        if (type === 'classes') flattenClass(editing.entry);
        if (type === 'equipment') aplatirEquipement(editing.entry);
        if (type === 'backgrounds') aplatirHistorique(editing.entry);
        entry = editing.entry;
        const box = $('hb-editor');
        box.innerHTML = `
            <div class="hb-form" data-type="${type}">
                <h2 class="rg-titre">${isNew ? 'Créer ' + UN[type] : 'Modifier « ' + esc(entry.name) + ' »'}</h2>
                <div class="hb-field hb-large">
                    <label class="hb-lbl">Nom</label>
                    <input class="hb-in" data-k="name" value="${esc(entry.name || '')}" placeholder="Son nom">
                </div>
                ${champEdition(entry, isNew)}
                ${SCHEMAS[type].map(f => f.si ? `<div data-si="${f.si}">${field(f, editing.entry)}</div>` : field(f, editing.entry)).join('')}
                <div class="hb-actions">
                    <button type="button" class="bb-btn bb-btn-plein" data-hb="save">Enregistrer</button>
                    <button type="button" class="bb-btn" data-hb="cancel">Annuler</button>
                    <span class="hb-msg" id="hb-msg"></span>
                </div>
            </div>`;
        wireForm(box, type);
        montrer(true);
        allongerTout();
    }

    // « V, S, M (une pincée de soufre) » : trois cases à cocher et le matériel.
    const COMPOS = [['V', 'Verbale', 'il faut parler'], ['S', 'Somatique', 'il faut une main libre'], ['M', 'Matérielle', 'il faut un objet']];
    function lireCompo(texte) {
        const m = String(texte || '').trim().match(/^((?:[VSM]\b[\s,.;]*)*)\(?([\s\S]*?)\)?$/);
        return { lettres: m[1].match(/[VSM]/g) || [], materiel: m[2].trim() };
    }
    function ecrireCompo(bloc) {
        const materiel = bloc.querySelector('[data-materiel]').value.trim();
        const lettres = [...bloc.querySelectorAll('[data-lettre]:checked')].map(c => c.dataset.lettre);
        return lettres.join(', ') + (materiel && lettres.includes('M') ? ` (${materiel})` : '');
    }

    /** Une zone de texte aussi haute que son texte (jamais plus petite qu'au départ). */
    function allonger(el) {
        if (!el.offsetParent) return;                          // cachée : rien à mesurer
        const haut = window.scrollY;
        el.style.height = 'auto';
        if (el.scrollHeight > el.clientHeight) el.style.height = el.scrollHeight + el.offsetHeight - el.clientHeight + 'px';
        window.scrollTo(0, haut);                              // la page ne saute pas pendant qu'on écrit
    }
    const allongerTout = () => $('hb-editor')?.querySelectorAll('.hb-ta:not(#hb-colle)').forEach(allonger);

    function field(f, e) {
        const v = e[f.k];
        const lbl = `<label class="hb-lbl">${esc(f.label)}</label>`;
        const ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
        let inner = '';
        switch (f.t) {
            case 'text':
                inner = `<input class="hb-in" data-k="${f.k}" value="${esc(v || '')}"${ph}>`; break;
            case 'compo': {
                const { lettres, materiel } = lireCompo(v);
                inner = `<div class="hb-compo" data-compo="${f.k}"><div class="hb-chips">` + COMPOS.map(([l, nom, aide]) =>
                    `<label class="hb-chip" title="${nom} : ${aide}"><input type="checkbox" data-lettre="${l}"${lettres.includes(l) || (l === 'M' && materiel) ? ' checked' : ''}> ${nom} (${l})</label>`).join('')
                    + `</div><input class="hb-in" data-materiel aria-label="Matériel nécessaire" value="${esc(materiel)}"${ph}></div>`; break;
            }
            case 'num':
                inner = `<input class="hb-in hb-num" type="number" data-k="${f.k}" value="${v == null ? '' : esc(v)}"`
                      + `${f.step ? ` step="${f.step}"` : ''}${f.min != null ? ` min="${f.min}"` : ''}`
                      + `${f.max != null ? ` max="${f.max}"` : ''}${ph}>`; break;
            case 'check':
                return `<div class="hb-field hb-inline"><label class="hb-check"><input type="checkbox" data-k="${f.k}"`
                     + `${v ? ' checked' : ''}> ${esc(f.label)}</label></div>`;
            case 'select': {
                const cur = v == null ? f.def : v;
                inner = `<select class="hb-in" data-k="${f.k}">`
                    + (f.free && cur && !f.opts.some(o => String(o[0]) === String(cur))
                        ? `<option value="${esc(cur)}" selected>${esc(cur)}</option>` : '')
                    + f.opts.map(o => `<option value="${esc(o[0])}"${String(o[0]) === String(cur) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')
                    + '</select>'; break;
            }
            case 'tags':
                inner = `<input class="hb-in" data-k="${f.k}" data-join="1" value="${esc((v || []).join(', '))}"${ph}>`; break;
            case 'lines':
                inner = `<textarea class="hb-in hb-ta" rows="4" data-k="${f.k}" data-split="line"${ph}>${esc((v || []).join('\n'))}</textarea>`; break;
            case 'paras':
                inner = `<textarea class="hb-in hb-ta" rows="${f.rows || 4}" data-k="${f.k}" data-split="para"${ph}>${esc((v || []).join('\n\n'))}</textarea>`; break;
            case 'line':
                inner = `<textarea class="hb-in hb-ta" rows="2" data-k="${f.k}"${ph}>${esc(v || '')}</textarea>`; break;
            case 'abil':
                inner = `<div class="hb-abil">` + ABILITIES.map(a =>
                    `<label><span>${a[1]}</span><input type="number" class="hb-in hb-num" data-abil="${f.k}" data-a="${a[0]}" `
                    + `value="${(v && v[a[0]] != null) ? esc(v[a[0]]) : (f.bonus ? '' : 10)}"${f.bonus ? ' placeholder="0"' : ''}></label>`).join('')
                    + `</div>`; break;
            case 'saves':
                inner = `<div class="hb-chips">` + ABILITIES.map(a =>
                    `<label class="hb-chip"><input type="checkbox" data-save="${a[1]}"`
                    + `${(v || []).includes(a[1]) ? ' checked' : ''}> ${a[1]}</label>`).join('') + `</div>`; break;
            case 'skills':
                inner = `<div class="hb-chips">` + SKILLS.map(s =>
                    `<label class="hb-chip"><input type="checkbox" data-skill="${esc(s)}"`
                    + `${(v || []).includes(s) ? ' checked' : ''}> ${esc(s)}</label>`).join('') + `</div>`; break;
            case 'parent':
                inner = `<select class="hb-in" data-k="${f.k}" data-parent="${f.of}"><option value="">Chargement…</option></select>`; break;
            case 'named':
                return namedList(f, v || []);
            case 'levels':
                return `<div class="hb-field hb-levels-field" data-levels="1">${lbl}
                    <p class="hb-note">Les aptitudes se placent d'elles-mêmes à partir du niveau indiqué
                    sur chacune. Les emplacements de sort suivent le type de lanceur choisi plus haut.</p>
                    <div class="hb-cols">
                        <label class="hb-lbl-sm">Colonnes propres à la classe</label>
                        <input class="hb-in" data-k="_cols" value="${esc((e.level_columns || []).map(c => c.label).join(', '))}"
                               placeholder="Ex : Rages, Dégâts de rage">
                    </div>
                    <div class="hb-scroll" id="hb-levels-grid"></div></div>`;
            default:
                inner = '';
        }
        const large = ['compo', 'lines', 'paras', 'line', 'abil', 'saves', 'skills'].includes(f.t);
        return `<div class="hb-field${large ? ' hb-large' : ''}">${lbl}${inner}</div>`;
    }

    function namedList(f, items) {
        return `<div class="hb-field hb-named" data-named="${f.k}"${f.level ? ' data-level="1"' : ''}>
            <label class="hb-lbl">${esc(f.label)}</label>
            <div class="hb-named-rows">${items.map(it => namedRow(f, it)).join('')}</div>
            <button type="button" class="bb-lien" data-hb="add-named">Ajouter une ligne</button>
        </div>`;
    }

    function namedRow(f, it) {
        it = it || {};
        const text = Array.isArray(it.text) ? it.text.join('\n\n') : (it.text || '');
        return `<div class="hb-named-row">
            <div class="hb-named-head">
                <input class="hb-in hb-named-name" data-nk="name" value="${esc(it.name || '')}" placeholder="Nom">
                ${f.level ? `<input class="hb-in hb-num hb-named-lvl" type="number" min="1" max="20" data-nk="level"
                    value="${it.level || ''}" placeholder="Niv." title="Niveau d'obtention">` : ''}
                <button type="button" class="bb-lien" data-hb="del-named">Retirer</button>
            </div>
            <textarea class="hb-in hb-ta" rows="3" data-nk="text" placeholder="Description">${esc(text)}</textarea>
        </div>`;
    }

    function wireForm(box, type) {
        box.querySelectorAll('[data-hb]').forEach(b => b.addEventListener('click', (ev) => {
            const act = b.dataset.hb;
            if (act === 'save') { saveForm(box, type); return; }
            if (act === 'cancel') { if (retour) window.navTo(lastScreen); else openType(type); return; }
            if (act === 'add-named') {
                const wrap = b.closest('.hb-named');
                const f = SCHEMAS[type].find(x => x.k === wrap.dataset.named) || {};
                wrap.querySelector('.hb-named-rows').insertAdjacentHTML('beforeend', namedRow(f, {}));
                wireNamedDeletes(wrap);
                wrap.querySelector('.hb-named-row:last-child .hb-named-name')?.focus();
                refreshLevels(box, type);
                return;
            }
            if (act === 'del-named') {
                ev.preventDefault();
                b.closest('.hb-named-row').remove();
                refreshLevels(box, type);
            }
        }));
        box.querySelectorAll('.hb-named').forEach(wireNamedDeletes);
        // Le matériel ne se demande que si la case M est cochée.
        box.querySelectorAll('[data-compo]').forEach(b => {
            const m = b.querySelector('[data-lettre="M"]'), champ = b.querySelector('[data-materiel]');
            const voir = () => { champ.hidden = !m.checked; };
            m.addEventListener('change', () => { voir(); if (m.checked) champ.focus(); });
            voir();
        });
        box.querySelectorAll('.hb-form').forEach(form => {
            form.addEventListener('input', (e) => { if (e.target.matches('.hb-ta')) allonger(e.target); });
            form.addEventListener('change', (e) => { if (e.target.matches('[data-k="category"]')) allongerTout(); });
        });
        fillParents(box, type);
        if (type === 'equipment') {
            const genre = box.querySelector('[data-k="category"]');
            const montrer = () => box.querySelectorAll('[data-si]').forEach(el => { el.hidden = el.dataset.si !== genre.value; });
            genre.addEventListener('change', montrer);
            montrer();
        }
        if (type === 'classes') {
            refreshLevels(box, type);
            box.addEventListener('input', (e) => {
                if (e.target.matches('[data-k="_cols"], [data-k="caster"], [data-nk="level"], [data-nk="name"]')) {
                    refreshLevels(box, type);
                }
            });
            box.addEventListener('change', (e) => {
                if (e.target.matches('[data-k="caster"]')) refreshLevels(box, type);
            });
        }
    }

    function wireNamedDeletes(wrap) {
        wrap.querySelectorAll('[data-hb="del-named"]').forEach(b => {
            if (b.dataset.wired) return;
            b.dataset.wired = '1';
            b.addEventListener('click', () => { b.closest('.hb-named-row').remove(); });
        });
    }

    /** Remplit les listes déroulantes « classe / race parente » (SRD + perso). */
    async function fillParents(box, type) {
        const sel = box.querySelector('[data-parent]');
        if (!sel) return;
        const cat = sel.dataset.parent === 'classes' ? 'classes' : 'races';
        let opts = [];
        try {
            const list = await window.SRD.category(cat);
            opts = list.map(e => [e.id, e.name + (e.source === 'perso' ? ' (perso)' : '')]);
        } catch (err) {
            opts = HB().list(cat).map(e => [e.id, e.name + ' (perso)']);
        }
        const cur = editing && editing.entry.parent;
        sel.innerHTML = '<option value="">— à choisir —</option>'
            + opts.map(o => `<option value="${esc(o[0])}"${o[0] === cur ? ' selected' : ''}>${esc(o[1])}</option>`).join('');
    }

    // ---------- Table de progression ----------
    async function slotsFor(caster) {
        return tableEmplacements(caster);
    }

    async function refreshLevels(box, type) {
        const grid = box.querySelector('#hb-levels-grid');
        if (!grid) return;
        const cols = parseCols(box);
        const feats = readNamed(box, 'features', true);
        const caster = box.querySelector('[data-k="caster"]')?.value || 'none';
        const model = await slotsFor(caster);
        const prev = editing && editing.entry.levels ? editing.entry.levels : [];
        const ranks = model
            ? [...new Set(model.flatMap(l => Object.keys(l.spell_slots || {})))].map(Number).sort((a, b) => a - b)
            : [];
        const pact = caster === 'pact' && model;

        const head = '<tr><th>Niv.</th><th>Maît.</th><th class="hb-col-feat">Aptitudes</th>'
            + cols.map(c => `<th>${esc(c.label)}</th>`).join('')
            + (caster !== 'none' ? '<th>Sorts mineurs</th><th>Sorts connus</th>' : '')
            + (pact ? '<th>Empl.</th><th>Rang</th>' : ranks.map(n => `<th>${n}</th>`).join(''))
            + '</tr>';

        const rows = [];
        for (let lv = 1; lv <= 20; lv++) {
            const old = prev.find(p => p.level === lv) || {};
            const m = model ? model.find(x => x.level === lv) : null;
            const names = feats.filter(f => Number(f.level) === lv).map(f => f.name).filter(Boolean);
            rows.push('<tr>'
                + `<td class="hb-lv">${lv}</td>`
                + `<td>+${Math.floor((lv - 1) / 4) + 2}</td>`
                + `<td class="hb-col-feat">${esc(names.join(', ')) || '—'}</td>`
                + cols.map(c => `<td><input class="hb-in hb-cell" data-lvcol="${esc(c.key)}" data-lv="${lv}"`
                    + ` value="${esc((old.class_specific || {})[c.key] ?? '')}"></td>`).join('')
                + (caster !== 'none'
                    ? `<td><input class="hb-in hb-cell" data-lvnum="cantrips_known" data-lv="${lv}" value="${esc(old.cantrips_known ?? (m ? m.cantrips_known ?? '' : ''))}"></td>`
                      + `<td><input class="hb-in hb-cell" data-lvnum="spells_known" data-lv="${lv}" value="${esc(old.spells_known ?? (m ? m.spells_known ?? '' : ''))}"></td>`
                    : '')
                + (pact
                    ? `<td class="hb-auto">${esc((m && m.class_specific && m.class_specific.spell_slots_count) ?? '—')}</td>`
                      + `<td class="hb-auto">${esc((m && m.class_specific && m.class_specific.slot_level) ?? '—')}</td>`
                    : ranks.map(n => `<td class="hb-auto">${esc((m && m.spell_slots && m.spell_slots[n]) ?? '—')}</td>`).join(''))
                + '</tr>');
        }
        grid.innerHTML = `<table class="hb-table"><thead>${head}</thead><tbody>${rows.join('')}</tbody></table>`;
    }

    function parseCols(box) {
        const raw = box.querySelector('[data-k="_cols"]')?.value || '';
        return raw.split(',').map(s => s.trim()).filter(Boolean).map(label => ({
            key: window.SRD.fold(label).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'col',
            label, field: 'class_specific'
        }));
    }

    function readNamed(box, key, withLevel) {
        const wrap = box.querySelector(`.hb-named[data-named="${key}"]`);
        if (!wrap) return [];
        return [...wrap.querySelectorAll('.hb-named-row')].map(r => {
            const name = r.querySelector('[data-nk="name"]').value.trim();
            const text = r.querySelector('[data-nk="text"]').value.trim();
            const out = { name, text: text ? text.split(/\n{2,}/).map(s => s.trim()).filter(Boolean) : [] };
            if (withLevel) {
                const lv = parseInt(r.querySelector('[data-nk="level"]')?.value, 10);
                if (lv >= 1 && lv <= 20) out.level = lv;
            }
            out.id = window.SRD.fold(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
            return out;
        }).filter(x => x.name);
    }

    // =====================================================
    // Enregistrement
    // =====================================================
    function saveForm(box, type) {
        // On part de l'entrée d'origine : ce que le formulaire ne montre pas (sous-classes
        // d'une classe importée, don d'un historique…) ne doit pas se perdre.
        const out = editing ? JSON.parse(JSON.stringify(editing.entry)) : {};

        box.querySelectorAll('[data-k]').forEach(el => {
            const k = el.dataset.k;
            if (k.startsWith('_')) return;
            if (el.type === 'checkbox') { out[k] = el.checked; return; }
            let v = el.value;
            if (el.dataset.join) { out[k] = v.split(',').map(s => s.trim()).filter(Boolean); return; }
            if (el.dataset.split === 'line') { out[k] = v.split('\n').map(s => s.trim()).filter(Boolean); return; }
            if (el.dataset.split === 'para') { out[k] = v.split(/\n{2,}/).map(s => s.trim()).filter(Boolean); return; }
            if (el.type === 'number') { out[k] = v === '' ? null : Number(v); return; }
            out[k] = v.trim();
        });
        out.edition = (box.querySelector('[name="hb-edition"]:checked') || {}).value || '';
        if (!out.edition) delete out.edition;
        box.querySelectorAll('[data-compo]').forEach(b => { out[b.dataset.compo] = ecrireCompo(b); });
        box.querySelectorAll('[data-abil]').forEach(el => {
            const k = el.dataset.abil;
            out[k] = out[k] || {};
            if (el.value !== '') out[k][el.dataset.a] = Number(el.value);
        });
        const saves = [...box.querySelectorAll('[data-save]:checked')].map(el => el.dataset.save);
        if (box.querySelector('[data-save]')) out.saves = saves;
        const skills = [...box.querySelectorAll('[data-skill]:checked')].map(el => el.dataset.skill);
        box.querySelectorAll('.hb-named').forEach(w => {
            const f = SCHEMAS[type].find(x => x.k === w.dataset.named) || {};
            out[w.dataset.named] = readNamed(box, w.dataset.named, !!f.level);
        });

        // Les <select> rendent toujours une chaîne : on rétablit les nombres,
        // sinon `hit_die` vaudrait "10" et les comparaisons numériques rateraient.
        SCHEMAS[type].filter(f => f.num).forEach(f => {
            if (out[f.k] !== '' && out[f.k] != null) out[f.k] = Number(out[f.k]);
        });

        if (!out.name) { msg('Il faut au moins un nom.', true); return; }

        // Mises en forme propres à certains types : on range les champs comme
        // le fait le SRD, pour que renderEntry n'ait pas de cas particulier.
        if (type === 'equipment') {
            rangerEquipement(out);
        }
        if (type === 'monsters') {
            // Le FP sert aussi à trier et à filtrer (Forme sauvage) : il faut un nombre.
            const [a, b] = String(out.cr_display || '0').replace(',', '.').split('/');
            out.cr = (parseFloat(a) || 0) / (parseFloat(b) || 1);
            delete out.cr_text;
        }
        if (type === 'subclasses' || type === 'subraces') {
            if (!out.parent) { msg('Choisis d’abord le parent.', true); return; }
            const sel = box.querySelector('[data-parent]');
            out.parent_name = sel.options[sel.selectedIndex].text.replace(/ \(perso\)$/, '');
        }
        if (type === 'classes') {
            out.proficiencies = {
                armor: out.armor || '', weapons: out.weapons || '', tools: out.tools || '',
                saves: saves,
                skills: { choose: out.skill_choose || 0, from: skills,
                          text: (out.skill_choose ? out.skill_choose + ' au choix' : '')
                                + (skills.length ? ' parmi : ' + skills.join(', ') : '') }
            };
            out.equipment = { intro: 'Vous débutez avec l’équipement suivant :',
                              items: out.equipment_items || [] };
            out.spellcasting = { type: out.caster || 'none', ability: out.cast_ability || '' };
            ['armor', 'weapons', 'tools', 'skill_choose', 'skill_from', 'equipment_items', 'cast_ability', 'saves']
                .forEach(k => delete out[k]);
            out.level_columns = parseCols(box);
            out.levels = collectLevels(box, out);
            delete out.caster;
        }
        if (type === 'backgrounds' && Array.isArray(out.skills)) {
            out.proficiencies = { skills: out.skills, tools: out.tools || '', languages: out.languages || '' };
        }

        try {
            const saved = HB().save(type, out);
            // Créé depuis une rubrique des règles : on y retourne, sur la nouvelle fiche.
            if (retour) {
                const t = HB().TYPES.find(x => x.id === type) || {};
                retour = false;
                window.RulesPage.revenir(t.cat, t.parent ? out.parent : saved.id, saved.edition);
                if (window.showAppToast) window.showAppToast(`« ${saved.name} » enregistré.`, '#3d7a3d');
                return;
            }
            openType(type);
            if (window.showAppToast) window.showAppToast(`« ${saved.name} » enregistré.`, '#3d7a3d');
        } catch (e) {
            msg(e.message, true);
        }
    }

    /** Fabrique levels[] : le squelette officiel (maîtrise, emplacements) plus
     *  ce que l'utilisateur a saisi ; les aptitudes viennent de leur niveau. */
    function collectLevels(box, out) {
        const cols = out.level_columns || [];
        const feats = out.features || [];
        const caster = (out.spellcasting || {}).type;
        const model = tableEmplacements(caster);
        const levels = [];
        for (let lv = 1; lv <= 20; lv++) {
            const m = model ? model.find(x => x.level === lv) : null;
            const mine = feats.filter(f => Number(f.level) === lv);
            const row = {
                level: lv,
                prof_bonus: Math.floor((lv - 1) / 4) + 2,
                features: mine.map(f => f.id),
                feature_labels: mine.map(f => f.name)
            };
            const cs = {};
            cols.forEach(c => {
                const el = box.querySelector(`[data-lvcol="${c.key}"][data-lv="${lv}"]`);
                const v = el && el.value.trim();
                if (v) cs[c.key] = /^\d+$/.test(v) ? Number(v) : v;
            });
            if (caster && caster !== 'none') {
                ['cantrips_known', 'spells_known'].forEach(k => {
                    const el = box.querySelector(`[data-lvnum="${k}"][data-lv="${lv}"]`);
                    const v = el && el.value.trim();
                    if (v) row[k] = /^\d+$/.test(v) ? Number(v) : v;
                });
                if (m && m.spell_slots) row.spell_slots = Object.assign({}, m.spell_slots);
                if (m && m.class_specific && m.class_specific.spell_slots_count != null) {
                    cs.spell_slots_count = m.class_specific.spell_slots_count;
                    cs.slot_level = m.class_specific.slot_level;
                }
            }
            if (Object.keys(cs).length) row.class_specific = cs;
            levels.push(row);
        }
        return levels;
    }

    function msg(text, bad) {
        const el = $('hb-msg');
        if (!el) return;
        el.textContent = text;
        el.className = 'hb-msg' + (bad ? ' is-bad' : ' is-ok');
    }

    // =====================================================
    // Coller un texte : nettoyé, puis rangé dans les cases (coller-texte.js)
    // =====================================================
    function collerPropre(ev) {
        const el = ev.target;
        if (!ev.clipboardData || !el.matches || !el.matches('textarea, input:not([type]), input[type="text"]')) return;
        let t = window.CollerTexte.duPressePapiers(ev.clipboardData);
        if (!t) return;                                        // rien de lisible : le navigateur fait comme d'habitude
        if (el.tagName === 'INPUT') t = t.replace(/\s*\n\s*/g, ' ');
        // Une ligne vide sépare les paragraphes dans la description d'une entrée.
        else if (el.dataset.split === 'para' || el.dataset.nk === 'text') t = t.replace(/\n+/g, '\n\n');
        ev.preventDefault();
        // Cette commande garde l'annulation (Ctrl+Z), contrairement à une écriture directe.
        if (!document.execCommand('insertText', false, t)) {
            el.setRangeText(t, el.selectionStart, el.selectionEnd, 'end');
            el.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }

    // Les types que le site sait lire. `repere` : sans aucune de ces cases, ce n'est pas le bon texte.
    const LECTURES = {
        spells: { titre: 'Coller le texte d’un sort', lire: 'lireSort', repere: ['level', 'casting_time', 'duration'],
            aide: 'Copie un sort depuis une page ou un PDF, de son nom jusqu’à la fin de sa description, puis colle-le ici.',
            refus: 'Je ne reconnais pas un sort. Vérifie que tu as copié aussi le niveau, la portée et la durée.' },
        monsters: { titre: 'Coller le texte d’un monstre', lire: 'lireMonstre', repere: ['ac', 'hp', 'abilities'],
            aide: 'Copie un monstre depuis une page ou un PDF, de son nom jusqu’à sa dernière action, puis colle-le ici.',
            refus: 'Je ne reconnais pas un monstre. Vérifie que tu as copié aussi la classe d’armure et les points de vie.' },
        'classes': { titre: 'Coller le texte d’une classe', lire: 'lireClasse', repere: ['hit_die', 'saves', 'features'],
            aide: 'Copie la page d’une classe, de son nom jusqu’à la fin de ses aptitudes, avec sa table des niveaux, puis colle-la ici.',
            refus: 'Je ne reconnais pas une classe. Vérifie que tu as copié aussi le dé de vie, les maîtrises et les aptitudes.' },
        'subclasses': { titre: 'Coller le texte d’une sous-classe', lire: 'lireSousClasse', repere: ['features'],
            aide: 'Copie une seule sous-classe, de son nom jusqu’à sa dernière aptitude, puis colle-la ici.',
            refus: 'Je ne reconnais pas une sous-classe. Chaque aptitude doit avoir son titre sur une ligne à part.' },
        'races': { titre: 'Coller le texte d’une race', lire: 'lireRace', repere: ['speed', 'traits'],
            aide: 'Copie une race ou une espèce, de son nom jusqu’à son dernier trait, puis colle-la ici.',
            refus: 'Je ne reconnais pas une race. Vérifie que tu as copié aussi la vitesse, la taille et les traits.' },
        'subraces': { titre: 'Coller le texte d’une sous-race', lire: 'lireSousRace', repere: ['traits'],
            aide: 'Copie une seule sous-race, de son nom jusqu’à son dernier trait, puis colle-la ici.',
            refus: 'Je ne reconnais pas une sous-race. Vérifie que tu as copié aussi ses traits.' },
        'backgrounds': { titre: 'Coller le texte d’un historique', lire: 'lireHistorique', repere: ['skills', 'equipment_text'],
            aide: 'Copie un historique, de son nom jusqu’à la fin de sa description, puis colle-le ici.',
            refus: 'Je ne reconnais pas un historique. Vérifie que tu as copié aussi les compétences et l’équipement.' },
        'feats': { titre: 'Coller le texte d’un don', lire: 'lireDon', repere: ['desc'],
            aide: 'Copie un don, de son nom jusqu’à la fin de sa description, puis colle-le ici.',
            refus: 'Il me faut le nom du don, puis sa description à la ligne.' },
        'magic-items': { titre: 'Coller le texte d’un objet magique', lire: 'lireObjetMagique', repere: ['type', 'rarity'],
            aide: 'Copie un objet magique, de son nom jusqu’à la fin de sa description, puis colle-le ici.',
            refus: 'Je ne reconnais pas un objet magique. Vérifie que tu as copié aussi la ligne du type et de la rareté.' },
        'equipment': { titre: 'Coller le texte d’un objet', lire: 'lireEquipement', repere: [],
            aide: 'Copie une arme, une armure ou un objet : sa fiche, ou sa ligne dans un tableau. Puis colle-le ici.',
            refus: 'Je ne trouve ni prix, ni poids, ni dégâts, ni description. Copie la ligne entière de l’objet.' },
        'conditions': { titre: 'Coller le texte d’un état', lire: 'lireEtat', repere: ['desc'],
            aide: 'Copie un état, de son nom jusqu’à son dernier effet, puis colle-le ici.',
            refus: 'Il me faut le nom de l’état, puis ses effets à la ligne.' }
    };

    function ouvrirCollage() {
        const type = currentType, L = LECTURES[type];
        editing = null;
        const box = $('hb-editor');
        box.innerHTML = `<div class="hb-form">
            <h2 class="rg-titre">${L.titre}</h2>
            <p class="hb-note">${L.aide}
            Les liens, les petits numéros et les tirets inutiles s’enlèvent tout seuls.</p>
            <textarea class="hb-in hb-ta" id="hb-colle" rows="14" aria-label="Texte à coller"></textarea>
            <div class="hb-actions">
                <button type="button" class="bb-btn bb-btn-plein" id="hb-colle-ok">Remplir les cases</button>
                <button type="button" class="bb-btn" id="hb-colle-non">Annuler</button>
                <span class="hb-msg" id="hb-msg" aria-live="polite"></span>
            </div>
        </div>`;
        montrer(true);
        $('hb-colle-non').addEventListener('click', () => { if (retour) window.navTo(lastScreen); else openType(type); });
        $('hb-colle-ok').addEventListener('click', () => {
            const texte = $('hb-colle').value;
            if (!texte.trim()) { msg('Colle d’abord un texte.', true); return; }
            const { entree, manque, note, reconnu } = window.CollerTexte[L.lire](texte);
            if (reconnu === false || (L.repere.length && L.repere.every(k => manque.some(m => m.k === k)))) {
                msg(L.refus, true);
                return;
            }
            openEditor(type, entree, true);
            const form = box.querySelector('.hb-form');
            form.querySelector('h2').insertAdjacentHTML('afterend', `<p class="hb-colle-bilan">${manque.length
                ? `Cases remplies. Je n’ai pas trouvé ${esc(manque.map(m => m.nom).join(', '))} : regarde les cases entourées.`
                : 'Toutes les cases sont remplies.'} ${note ? esc(note) + ' ' : ''}Relis avant d’enregistrer.</p>`);
            manque.forEach(({ k }) => {
                const cases = { saves: '[data-save]', skills: '[data-skill]' }[k];
                const c = form.querySelector(`[data-k="${k}"], [data-compo="${k}"], [data-abil="${k}"], [data-named="${k}"] .hb-add`)
                    || (cases && form.querySelector(cases)?.closest('.hb-field')); if (!c) return;
                c.classList.add('hb-a-voir');
                ['input', 'change', 'click'].forEach(ev => c.addEventListener(ev, () => c.classList.remove('hb-a-voir'), { once: true }));
            });
        });
        $('hb-colle').focus({ preventScroll: true });
    }

    // =====================================================
    // Copier une entrée du SRD comme point de départ
    // =====================================================
    function openDuplicate() {
        const t = HB().TYPES.find(x => x.id === currentType) || {};
        const box = $('hb-editor');
        box.innerHTML = `<div class="hb-form">
            <h2 class="rg-titre">Partir d’un modèle</h2>
            <p class="hb-note">Choisis dans les ${PLURIEL[currentType].toLowerCase()} du site : le formulaire se remplit, et tu changes ce que tu veux. L’original ne bouge pas.</p>
            <div class="hb-field hb-large">
                <label class="hb-lbl" for="hb-dup-q">Son nom</label>
                <input type="search" class="hb-in" id="hb-dup-q" placeholder="Deux lettres suffisent" autocomplete="off">
            </div>
            <div id="hb-dup-res" class="hb-dup-res"></div>
            <div class="hb-actions"><button type="button" class="bb-btn" id="hb-dup-cancel">Annuler</button></div>
        </div>`;
        montrer(true);
        $('hb-dup-cancel').addEventListener('click', () => openType(currentType));
        let token = 0;
        $('hb-dup-q').addEventListener('input', async (e) => {
            const q = e.target.value.trim();
            const mine = ++token;
            if (q.length < 2) { $('hb-dup-res').innerHTML = ''; return; }
            let res = [];
            try { res = await window.SRD.search(q, { limit: 40, category: t.cat }); }
            catch (err) { $('hb-dup-res').innerHTML = `<p>${esc(err.diagnostic || err.message)}</p>`; return; }
            if (mine !== token) return;
            const wanted = res.filter(r => !r.perso && matchesType(currentType, r));
            $('hb-dup-res').innerHTML = wanted.length
                ? `<ul class="rg-livres">${wanted.map(r => `<li><button type="button" data-id="${esc(r.id)}">${window.Icones.svg(currentType)}<strong>${esc(r.name)}</strong><span>${esc(r.subtitle)}</span></button></li>`).join('')}</ul>`
                : '<p>Aucun résultat.</p>';
            $('hb-dup-res').querySelectorAll('[data-id]').forEach(b =>
                b.addEventListener('click', () => duplicateFrom(t.cat, b.dataset.id)));
        });
        setTimeout(() => $('hb-dup-q').focus(), 50);
    }

    /** Sous-classes et sous-races partagent la catégorie de leur parent :
     *  on les distingue au sous-titre de l'index. */
    function matchesType(type, r) {
        const isSub = /^Sous-/.test(r.subtitle || '');
        if (type === 'subclasses' || type === 'subraces') return isSub;
        if (type === 'classes' || type === 'races') return !isSub;
        return true;
    }

    async function duplicateFrom(cat, id) {
        let src;
        try { src = await window.SRD.entry(cat, id); }
        catch (e) { msg(e.message, true); return; }
        if (!src) return;
        const copy = JSON.parse(JSON.stringify(src));
        delete copy.id; delete copy.source; delete copy._type; delete copy.edition;
        copy.name = (copy.name || '') + ' (variante)';
        // Les sous-entrées se créent séparément : on ne les recopie pas.
        delete copy.subclasses; delete copy.subraces;
        if (currentType === 'classes') flattenClass(copy);
        if (currentType === 'subclasses' || currentType === 'subraces') {
            copy.parent = src.parent || '';
            copy.parent_name = src.parent_name || '';
        }
        openEditor(currentType, copy, true);
    }

    // ---------- Équipement : du formulaire (à plat, en français) aux données ----------
    // La fiche reconnaît une arme ou une armure à des mots-clés anglais communs aux
    // deux éditions ; on écrit en français, la traduction se fait ici.
    const enFrancais = (table, v) => (window.SRDAuto && window.SRDAuto[table][v]) || v;
    function enCle(table, texte) {
        const net = (s) => window.SRD.fold(String(s)).replace(/^(a|de|d)\s+|^d['’]/, '').replace(/s$/, '').trim();
        const hit = Object.entries((window.SRDAuto || {})[table] || {}).find(([k, fr]) => k === texte || net(fr) === net(texte));
        return hit ? hit[0] : texte;
    }
    function aplatirEquipement(e) {
        if (!e.category) e.category = e.damage ? 'weapon' : e.armor_class ? 'armor' : 'adventuring-gear';
        if (e.damage) { e.damage_dice = e.damage.dice; e.damage_type = enFrancais('DMG_FR', e.damage.type); }
        e.properties = (e.properties || []).map(p => enFrancais('PROP_FR', p));
        const portee = e.throw_range_m || e.range_m || {};
        e.range_normal = portee.normal; e.range_long = portee.long;
        e.ac_base = (e.armor_class || {}).base;
    }
    function rangerEquipement(o) {
        const arme = o.category === 'weapon', armure = o.category === 'armor';
        const { damage_dice, damage_type, range_normal, range_long, ac_base } = o;
        const props = (o.properties || []).map(p => enCle('PROP_FR', p));
        // Ce qui dépend du genre est refait de zéro, textes déjà rédigés compris.
        ['damage', 'range_m', 'throw_range_m', 'armor_class', 'armor_class_text', 'properties_text', 'mastery_name',
            'damage_dice', 'damage_type', 'range_normal', 'range_long', 'ac_base'].forEach(k => delete o[k]);
        if (arme) {
            o.properties = props;
            if (damage_dice) o.damage = { dice: damage_dice, type: enCle('DMG_FR', damage_type || '') };
            const portee = range_normal ? Object.assign({ normal: range_normal }, range_long ? { long: range_long } : {}) : null;
            // Une arme de corps à corps « lancer » garde son allonge ; sa portée est celle du jet.
            if (portee && props.includes('thrown') && o.weapon_range === 'Melee') { o.range_m = { normal: 1.5 }; o.throw_range_m = portee; }
            else if (portee) o.range_m = portee;
            const botte = SCHEMAS.equipment.find(f => f.k === 'mastery').opts.find(x => x[0] && x[0] === o.mastery);
            if (botte) o.mastery_name = botte[1]; else delete o.mastery;
        } else ['weapon_category', 'weapon_range', 'versatile_damage', 'properties', 'mastery'].forEach(k => delete o[k]);
        if (armure) {
            const bouclier = o.armor_category === 'Shield';
            o.armor_class = { base: ac_base != null ? ac_base : (bouclier ? 2 : 10), dex_bonus: /Light|Medium/.test(o.armor_category) };
            if (o.armor_category === 'Medium') o.armor_class.max_bonus = 2;
        } else ['armor_category', 'str_minimum', 'stealth_disadvantage'].forEach(k => delete o[k]);
    }

    function aplatirHistorique(e) {
        const p = e.proficiencies || {};
        if (!e.skills) e.skills = p.skills || [];
        if (!e.tools) e.tools = p.tools || '';
        if (!e.languages) e.languages = p.languages || '';
    }

    /** Remet les champs imbriqués du SRD à plat, comme les attend le formulaire. */
    function flattenClass(c) {
        const p = c.proficiencies || {};
        c.armor = p.armor || ''; c.weapons = p.weapons || ''; c.tools = p.tools || '';
        c.saves = p.saves || [];
        c.skill_choose = (p.skills || {}).choose || 0;
        c.skill_from = (p.skills || {}).from || [];
        c.equipment_items = (c.equipment || {}).items || [];
        c.caster = (c.spellcasting || {}).type || 'none';
        c.cast_ability = (c.spellcasting || {}).ability || '';
    }

    // =====================================================
    /** `action` : 'nouveau', 'coller' ou 'modifier' (avec `id`), pour arriver droit au but. */
    function open(fromScreen, type, action, id) {
        build();
        lastScreen = fromScreen || 'rules-screen';
        window.navTo('homebrew-screen');
        openType(type || currentType);
        retour = !!action;
        if (action === 'nouveau') { startNew(); $('hb-editor').querySelector('[data-k="name"]')?.focus({ preventScroll: true }); }
        if (action === 'coller') ouvrirCollage();
        if (action === 'modifier' && HB().get(currentType, id)) openEditor(currentType, HB().get(currentType, id), false);
    }

    window.Homebrew = { open };
})();
