// =====================================================
// cosmetics.js — le décor : fond du site, couleurs, matière des dés, cadres
//
// Applique les choix au démarrage, puis remplit les rubriques « Fond et couleurs »
// et « Dés et cadres » du menu (menu.js). Tout est gratuit et réglé PAR APPAREIL,
// sous le préfixe `dnd-`. Les couleurs elles-mêmes sont appliquées par script.js
// (window.applyTheme) : une seule vérité.
// =====================================================
(function () {
    'use strict';
    const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
    const del = (k) => { try { localStorage.removeItem(k); } catch (e) {} };
    const poser = (k, v) => v ? set(k, v) : del(k);
    const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const $ = (id) => document.getElementById(id);

    // L'ordre est celui des échantillons dans IMG/fonds/apercus.webp (style-decor.css).
    const FONDS = [['', 'Cuir'], ['velin', 'Vélin'], ['carte', 'Vieille carte'], ['bois', 'Table de taverne'], ['pierre', 'Donjon'], ['foret', 'Sous-bois'], ['nuit', 'Ciel étoilé'], ['braise', 'Braises'], ['encre', 'Papier marbré']];
    const PALETTES = [
        ['academia', 'Academia', '#7A2828', '#C49B35'],
        ['foret', 'Forêt', '#2c5f3f', '#b89b4a'],
        ['nuit', 'Nuit', '#2f3b6b', '#9fb3c8']
    ];
    const CADRES = [['', 'Aucun'], ['laiton', 'Laiton'], ['oxblood', 'Sang'], ['runes', 'Runes'], ['feuilles', 'Feuillage']];
    const DES = [4, 6, 8, 10, 12, 20, 100];
    const SILHOUETTE = '<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="currentColor" d="M20 9C25 9 27 13 26 18C25 22 23 24 20 24S15 22 14 18C13 13 15 9 20 9M8 35C9 28 14 26 20 26S31 28 32 35A20 20 0 0 1 8 35"/></svg>';
    const MAX_THEMES = 12;
    const D20 = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3L28 10V22L16 29L4 22V10L16 3"/><path fill="none" d="M16 9L9 20H23L16 9M16 3V9M4 10L16 9L28 10M4 22L9 20L16 29L23 20L28 22"/></svg>';

    // ---------- Appliquer ----------
    function appliquer() {
        const connu = (liste, cle) => liste.some(x => x[0] === cle) ? cle : '';
        // Une image à soi passe devant le fond choisi.
        const image = get('dnd-custom-background-image');
        document.body.setAttribute('data-bg', image ? '' : connu(FONDS, get('dnd-bg-style') || ''));
        document.body.setAttribute('data-frame-portrait', connu(CADRES, get('dnd-frame-portrait') || ''));
        document.body.setAttribute('data-frame-sheet', connu(CADRES, get('dnd-frame-sheet') || ''));
        window.applyTheme?.();
    }
    /** Efface d'abord toutes les couleurs choisies : un ancien réglage survivrait au changement. */
    function poserCouleurs(couleurs, palette) {
        (window.THEME_COLOR_KEYS || []).forEach(del);
        Object.entries(couleurs).forEach(([k, v]) => set(k, v));
        poser('dnd-theme-palette', palette);
    }

    // ---------- Les thèmes que l'on garde ----------
    const themes = () => { try { return JSON.parse(get('dnd-theme-saved') || '[]') || []; } catch (e) { return []; } };
    function garderTheme(nom) {
        const couleurs = {};
        (window.THEME_COLOR_KEYS || []).forEach(k => { const v = get(k); if (v) couleurs[k] = v; });
        const liste = themes();
        if (!Object.keys(couleurs).length) return 'Choisis d’abord une couleur, puis garde ton mélange.';
        if (liste.length >= MAX_THEMES) return 'Douze mélanges au maximum. Supprimes-en un d’abord.';
        liste.push({ id: 't' + Date.now(), nom: nom.trim().slice(0, 40) || 'Sans nom', colors: couleurs });
        set('dnd-theme-saved', JSON.stringify(liste));
        return '';
    }

    // ---------- Dessiner ----------
    const carte = (quoi, cle, nom, choisie, apercu) =>
        `<button type="button" class="bb-carte${choisie ? ' is-on' : ''}" data-deco="${quoi}" data-cle="${esc(cle)}" aria-pressed="${choisie}">${apercu}${esc(nom)}</button>`;

    function maj() {
        if (!$('deco-fonds')) return;
        const image = !!get('dnd-custom-background-image');
        const fond = get('dnd-bg-style') || '';
        $('deco-fonds').innerHTML = FONDS.map(([c, n], i) => carte('fond', c, n, !image && c === fond, `<span class="mn-apercu" data-fond="${c}" style="--rang:${i}"></span>`)).join('');
        $('btn-change-bg').textContent = image ? 'Changer mon image' : 'Mettre une image à moi';
        $('btn-reset-bg').hidden = !image;

        const palette = get('dnd-theme-palette') || '';
        $('deco-palettes').innerHTML = PALETTES.map(([c, n, a, b]) => carte('palette', c, n, c === palette, `<span class="mn-apercu mn-duo"><i style="background:${a}"></i><i style="background:${b}"></i></span>`)).join('');
        $('deco-themes').innerHTML = themes().map(t => `<span><button type="button" class="bb-lien" data-deco="theme" data-cle="${esc(t.id)}">${esc(t.nom)}</button><button type="button" class="mn-oter" data-deco="oter" data-cle="${esc(t.id)}" aria-label="Supprimer ${esc(t.nom)}">×</button></span>`).join('');

        const matieres = window.getDiceMaterials ? window.getDiceMaterials() : [];
        $('deco-des').innerHTML = matieres.map(m => carte('de', m.key, m.name, !!m.active, `<span class="mn-de" style="--matiere:${esc(m.color || '#7a2828')}">${D20}</span>`)).join('')
            || '<p class="mn-aide">Ouvre la fiche d’un personnage pour choisir la matière de ses dés.</p>';
        const essai = $('deco-essai');
        essai.hidden = !window.essayerDe;
        if (!essai.firstChild) essai.innerHTML = 'Essayer' + DES.map(n => `<button type="button" class="bb-btn" data-essai-de="${n}">d${n}</button>`).join('') + '<output></output>';

        // Le vrai portrait du personnage ouvert, sinon une silhouette.
        const photo = $('app-screen')?.classList.contains('hidden') ? '' : ($('header-avatar')?.style.backgroundImage || '');
        const portrait = (k) => `<span class="mn-portrait" data-frame-portrait="${k}"${photo ? ` style="background-image:${esc(photo)}"` : ''}>${photo ? '' : SILHOUETTE}</span>`;
        const fiche = (k) => `<span class="mn-apercu mn-fiche" data-frame-sheet="${k}"></span>`;
        [['portrait', 'deco-cadre-portrait', portrait], ['sheet', 'deco-cadre-fiche', fiche]].forEach(([quoi, id, apercu]) => {
            const c = get('dnd-frame-' + quoi) || '';
            $(id).innerHTML = CADRES.map(([k, n]) => carte('cadre-' + quoi, k, n, k === c, apercu(k))).join('');
        });
    }

    /** Lance un dé pour voir sa matière : rien n'entre dans l'historique des jets. */
    async function essayer(faces) {
        const mot = document.querySelector('#deco-essai output');
        mot.textContent = 'Le dé roule…';
        try { mot.textContent = `d${faces} : ${await window.essayerDe(faces)}`; }
        catch (e) { mot.textContent = e.message === 'dice-box-busy' ? 'Attends que le dé s’arrête.' : 'Les dés en 3D ne sont pas prêts. Réessaie dans un instant.'; }
    }

    async function choisir(quoi, cle) {
        if (quoi === 'fond') {
            // Une image à soi passe devant tous les fonds : en choisir un, c'est la retirer.
            if (get('dnd-custom-background-image') && !await window.Dialogue.confirmer({
                titre: 'Retirer ton image de fond ?', message: 'Ce fond prendra sa place. Ton image restera dans tes fichiers, pas sur le site.', confirmer: 'Changer le fond'
            })) return;
            del('dnd-custom-background-image');
            window.applySavedBackground?.();
            poser('dnd-bg-style', cle);
        }
        if (quoi === 'palette') {
            const [c, , a, b] = PALETTES.find(p => p[0] === cle);
            poserCouleurs({ 'dnd-theme-primary': a, 'dnd-theme-accent': b }, c);
        }
        if (quoi === 'theme') poserCouleurs(themes().find(t => t.id === cle).colors, '');
        if (quoi === 'oter') set('dnd-theme-saved', JSON.stringify(themes().filter(t => t.id !== cle)));
        if (quoi === 'de') window.setDiceMaterial?.(cle);
        if (quoi === 'cadre-portrait') poser('dnd-frame-portrait', cle);
        if (quoi === 'cadre-sheet') poser('dnd-frame-sheet', cle);
        appliquer();
        maj();
        // Les échantillons viennent d'être redessinés : on rend sa place au clavier.
        document.querySelector(`#settings-dropdown [data-deco="${quoi}"][data-cle="${CSS.escape(cle)}"]`)?.focus({ preventScroll: true });
    }

    function init() {
        appliquer();
        const menu = $('settings-dropdown');
        if (!menu) return;
        menu.addEventListener('click', (e) => {
            const b = e.target.closest('[data-deco]');
            if (b) choisir(b.dataset.deco, b.dataset.cle);
            const de = e.target.closest('[data-essai-de]');
            if (de) essayer(de.dataset.essaiDe);
        });
        menu.addEventListener('input', (e) => {
            if (!e.target.matches('.color-picker') || !get('dnd-theme-palette')) return;
            del('dnd-theme-palette');       // une couleur changée à la main : ce n'est plus la palette toute faite
            maj();
        });
        $('deco-garder').addEventListener('submit', (e) => {
            e.preventDefault();
            const champ = $('deco-nom'), souci = garderTheme(champ.value);
            window.showAppToast(souci || 'Tes couleurs sont gardées.', souci ? 'info' : 'reussite');
            if (!souci) { champ.value = ''; maj(); }
        });
        $('btn-reset-theme').addEventListener('click', () => { del('dnd-theme-palette'); maj(); });
        document.addEventListener('menu:rubrique', maj);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    window.Cosmetics = { maj: () => { appliquer(); maj(); }, applyAll: appliquer };
})();
