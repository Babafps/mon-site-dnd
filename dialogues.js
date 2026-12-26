// =====================================================
// dialogues.js — confirmer, demander, informer
//
// Remplace confirm(), prompt() et alert() par des fenêtres au style du site.
// Chargé à la demande : charger.js pose la façade `Dialogue`, ce fichier la
// remplace au premier appel.
//
//   Dialogue.confirmer(o) → Promise<boolean>
//   Dialogue.demander(o)  → Promise<string | null>     (null : annulé)
//   Dialogue.informer(o)  → Promise<void>
//   Dialogue.choisir(o)   → Promise<valeur | null>     (null : annulé)
//   Dialogue.fenetre(o)   → Promise<résultat | annule> (contenu sur mesure)
//
// `o` est un texte (le message) ou un objet :
//   confirmer : { titre, message, icone, confirmer, annuler, danger,
//                 saisie: { attendu, etiquette } }  — il faut retaper `attendu`
//   demander  : { titre, message, etiquette, valeur, placeholder,
//                 type: 'text' | 'number', min, max, obligatoire,
//                 valider(texte) → message d'erreur ou '' , confirmer, annuler }
//   informer  : { titre, message, icone, bouton, type: 'info' | 'erreur' | 'reussite' }
//   choisir   : { titre, message, icone, confirmer, annuler, large,
//                 valeur,                       — l'option cochée d'entrée
//                 options: [{ valeur, titre, detail, note, ico, desactive }] }
//   fenetre   : { titre, message, icone, confirmer, annuler, large, danger,
//                 corps(boite) → Element|string,   — le contenu sur mesure
//                 resultat(signaler) → valeur      — undefined : reste ouverte
//                 annule }                         — ce que rend Échap / Annuler
//
// `fenetre` est la brique de base : elle ouvre une fenêtre au style du site
// avec un contenu quelconque, et hérite du piège à focus, d'Échap, de la file
// d'attente et de la feuille mobile. Les modules qui ont besoin d'une fenêtre
// riche (choix d'un emplacement de sort, gestion des classes) s'appuient
// dessus plutôt que de refaire un caisson à eux.
//
// Le focus reste piégé dans la fenêtre et revient à l'élément d'origine à la
// fermeture. Échap annule, Entrée valide (sauf sur un bouton, qui fait son
// propre clic). Sous 700 px, la fenêtre devient une feuille posée en bas de
// l'écran. Une seule fenêtre à la fois : les suivantes attendent leur tour.
// =====================================================
(function () {
    'use strict';

    const esc = (s) => String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const calme = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
    const plier = (s) => String(s == null ? '' : s).normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr');
    const FOCUSABLES = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
    const SCEAUX = { info: '✦', erreur: '!', reussite: '✓' };

    const CSS = `
    .dlg-voile { position: fixed; inset: 0; z-index: 100010; display: flex; align-items: center; justify-content: center; padding: 20px;
        background: rgba(12, 8, 6, .62); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); animation: dlgFondu .18s ease-out both; }
    .dlg-voile.sort { animation: dlgSortie .16s ease-in forwards; }
    .dlg { position: relative; box-sizing: border-box; width: min(32rem, 100%); max-height: calc(100vh - 40px); overflow: auto; padding: 1.5rem 1.7rem 1.2rem;
        background: var(--fond); border: 2px solid var(--trait); border-radius: 20px 7px 18px 8px / 8px 18px 7px 20px; box-shadow: 0 24px 60px rgba(0, 0, 0, .5);
        animation: dlgEntree .22s cubic-bezier(.2, .8, .2, 1) both; }
    .dlg.is-large { width: min(42rem, 100%); }
    .bb .dlg-titre { margin: 0 0 .8rem; padding: 0 0 .35rem; border: 0; border-bottom: 2.5px solid var(--or); border-radius: 0 0 40% 60% / 0 0 3px 2px; background: none; font: 400 1.7rem/1.2 var(--bb-capitales); letter-spacing: 0; text-transform: none; text-align: left; text-shadow: none; color: var(--or); }
    .dlg.is-danger, .dlg.t-erreur { border-color: var(--sang); }
    .bb.is-danger .dlg-titre, .bb.t-erreur .dlg-titre { color: var(--sang); border-color: var(--sang); }
    .dlg-message { margin: 0 0 1rem; font-size: 1.1rem; line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; }
    .dlg-champ { display: flex; flex-direction: column; gap: .3rem; margin: 0 0 1rem; }
    .dlg-champ label { font: 1.1rem var(--bb-capitales); color: var(--or); }
    .bb .dlg-saisie { font-size: 1.1rem; }
    .bb .dlg-saisie[aria-invalid="true"] { border-color: var(--sang); }
    .dlg-erreur { margin: 0 0 1rem; color: var(--sang); }
    .dlg-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: .6rem; }
    .bb.is-danger .dlg-principal { background: var(--sang); }
    /* Contenu sur mesure (Dialogue.fenetre / Dialogue.choisir) */
    .dlg-corps:not(:empty) { margin: 0 0 1rem; }
    .dlg-choix { display: flex; flex-direction: column; gap: .5rem; margin: 0; padding: 0; list-style: none; }
    .dlg-choix-opt { display: block; position: relative; }
    .dlg .dlg-choix-opt input { position: absolute; opacity: 0; width: 1px; height: 1px; }
    .dlg-choix-carte { display: flex; align-items: center; gap: .8rem; min-height: 3rem; padding: .6rem 1rem; cursor: pointer;
        border: 1.5px solid var(--trait); border-radius: 14px 4px 12px 5px / 5px 12px 4px 14px; }
    .dlg-choix-carte:hover { background: var(--creux); }
    .dlg-choix-opt input:checked + .dlg-choix-carte { border-color: var(--or); background: var(--creux); box-shadow: inset 0 0 0 1.5px var(--or); }
    .dlg-choix-opt input:focus-visible + .dlg-choix-carte { outline: 2px dashed var(--or); outline-offset: 2px; }
    .dlg-choix-opt input:disabled + .dlg-choix-carte { opacity: .45; cursor: not-allowed; }
    .dlg-choix-ico { flex: 0 0 auto; font-size: 1.15rem; line-height: 1; }
    .dlg-choix-txt { flex: 1 1 auto; min-width: 0; }
    .bb .dlg-choix-txt b { display: block; font: 1.2rem/1.25 var(--bb-texte); color: var(--encre); }
    .dlg-choix-txt i { display: block; font-size: 1rem; opacity: .8; }
    .dlg-choix-note { flex: 0 0 auto; opacity: .75; white-space: nowrap; }
    @keyframes dlgFondu { from { opacity: 0; } }
    @keyframes dlgSortie { to { opacity: 0; } }
    @keyframes dlgEntree { from { opacity: 0; transform: translateY(8px) scale(.97); } }
    @keyframes dlgMonte { from { transform: translateY(100%); } }
    @media (max-width: 700px) {
        .dlg-voile { align-items: flex-end; padding: 0; }
        .dlg { width: 100%; max-height: 88vh; border-width: 2px 0 0; border-radius: 16px 10px 0 0; padding: 20px 18px calc(16px + env(safe-area-inset-bottom, 0px)); animation-name: dlgMonte; }
        .dlg-actions { flex-direction: column-reverse; }
        .bb .dlg-btn { width: 100%; }
    }
    @media (prefers-reduced-motion: reduce) { .dlg-voile, .dlg-voile.sort, .dlg { animation: none !important; } }
    /* Un message qui arrive pendant une fenêtre ne doit pas couvrir ses boutons :
       sur téléphone, la fenêtre est posée en bas de l’écran. */
    @media (max-width: 700px) { body.dlg-ouvert .tst-pile-bas { bottom: calc(var(--dlg-hauteur, 60vh) + 12px); } }
    @media print { .dlg-voile { display: none !important; } }`;

    let stylesPoses = false;
    function styles() {
        if (stylesPoses) return;
        stylesPoses = true;
        const s = document.createElement('style');
        s.id = 'dialogues-styles';
        s.textContent = CSS;
        document.head.appendChild(s);
    }

    // Une fenêtre à la fois : chaque demande attend la fermeture de la précédente.
    let tour = Promise.resolve();
    function enFile(ouvrir) {
        const p = tour.then(() => new Promise(ouvrir));
        tour = p.then(() => {}, () => {});
        return p;
    }

    const options = (o, defauts) => Object.assign({}, defauts, typeof o === 'string' ? { message: o } : (o || {}));
    let numero = 0;

    /**
     * cfg : { role, titre, message, icone, type, danger, large, champ, actif(v),
     *         corps(boite), libelleValider, libelleAnnuler, annule,
     *         resultat(v, erreur) }
     * `resultat` renvoie la valeur à tenir, ou `undefined` pour rester ouvert.
     * `corps` reçoit la boîte et rend un élément (ou du HTML) posé entre le
     * message et le champ : c'est par là que passent les fenêtres sur mesure.
     */
    function monter(cfg, tenir) {
        styles();
        const id = 'dlg-' + (++numero);
        const avant = document.activeElement;
        const c = cfg.champ;
        const voile = document.createElement('div');
        voile.className = 'dlg-voile no-print';
        voile.innerHTML = `<div class="bb dlg t-${cfg.type || 'info'}${cfg.danger ? ' is-danger' : ''}${cfg.large ? ' is-large' : ''}" role="${cfg.role || 'dialog'}" aria-modal="true" aria-labelledby="${id}-titre"${cfg.message ? ` aria-describedby="${id}-message"` : ''}>
            <h2 class="dlg-titre" id="${id}-titre">${esc(cfg.titre)}</h2>
            ${cfg.message ? `<p class="dlg-message" id="${id}-message">${esc(cfg.message)}</p>` : ''}
            ${cfg.corps ? '<div class="dlg-corps"></div>' : ''}
            ${c ? `<div class="dlg-champ">
                <label for="${id}-champ">${esc(c.etiquette)}</label>
                <input id="${id}-champ" class="dlg-saisie" type="text" autocomplete="off" spellcheck="false" aria-describedby="${id}-erreur"${c.placeholder ? ` placeholder="${esc(c.placeholder)}"` : ''}>
            </div>` : ''}
            <p class="dlg-erreur" id="${id}-erreur" role="alert" hidden></p>
            <div class="dlg-actions">
                ${cfg.libelleAnnuler ? `<button type="button" class="bb-btn dlg-btn" data-dlg="annuler">${esc(cfg.libelleAnnuler)}</button>` : ''}
                <button type="button" class="bb-btn bb-btn-plein dlg-btn dlg-principal" data-dlg="valider">${esc(cfg.libelleValider)}</button>
            </div>
        </div>`;
        const boite = voile.querySelector('.dlg');
        const champ = voile.querySelector('.dlg-saisie');
        const erreur = voile.querySelector('.dlg-erreur');
        const principal = voile.querySelector('[data-dlg="valider"]');
        if (champ && c.valeur != null) champ.value = String(c.valeur);

        // Contenu sur mesure : monté avant l'insertion dans la page, pour que la
        // fenêtre n'apparaisse jamais à moitié remplie.
        const corps = voile.querySelector('.dlg-corps');
        if (corps && cfg.corps) {
            const rendu = cfg.corps(boite);
            if (rendu instanceof Node) corps.appendChild(rendu);
            else if (rendu != null) corps.innerHTML = String(rendu);
        }

        let fini = false;
        let observateur = null;      // suit la hauteur de la fenêtre : les messages se rangent au-dessus
        function fermer(valeur) {
            if (fini) return;
            fini = true;
            document.removeEventListener('focusin', garderFocus, true);
            voile.classList.add('sort');
            if (avant && avant.isConnected && typeof avant.focus === 'function') {
                try { avant.focus({ preventScroll: true }); } catch (e) { /* élément devenu inerte */ }
            }
            // La promesse n’est tenue qu’une fois la fenêtre RETIRÉE : jamais deux
            // fenêtres à la fois dans la page (ni pour les lecteurs d’écran), et la
            // suivante de la file s’ouvre sur un écran propre.
            if (observateur) { observateur.disconnect(); observateur = null; }
            document.documentElement.style.removeProperty('--dlg-hauteur');
            const partir = () => { voile.remove(); document.body.classList.remove('dlg-ouvert'); tenir(valeur); };
            if (calme()) partir(); else setTimeout(partir, 170);
        }
        function signaler(msg) {
            erreur.textContent = msg || '';
            erreur.hidden = !msg;
            if (champ) champ.setAttribute('aria-invalid', msg ? 'true' : 'false');
        }
        const majBouton = () => { if (cfg.actif) principal.disabled = !cfg.actif(champ ? champ.value : ''); };
        function valider() {
            if (principal.disabled) return;
            const r = cfg.resultat(champ ? champ.value : undefined, signaler);
            if (r !== undefined) fermer(r);
        }

        voile.addEventListener('click', (e) => {
            const b = e.target.closest('[data-dlg]');
            if (b) { if (b.dataset.dlg === 'annuler') fermer(cfg.annule); else valider(); return; }
            if (e.target === voile) fermer(cfg.annule);
        });
        voile.addEventListener('keydown', (e) => {
            // Aucun raccourci de la fiche, ni aucune autre fenêtre, ne doit réagir derrière.
            e.stopPropagation();
            if (e.key === 'Escape') { e.preventDefault(); fermer(cfg.annule); return; }
            if (e.key === 'Enter' && !e.isComposing) {
                const t = e.target;
                if (t.tagName === 'BUTTON' || t.tagName === 'TEXTAREA') return;
                e.preventDefault();
                valider();
                return;
            }
            if (e.key === 'Tab') {
                const liste = [...boite.querySelectorAll(FOCUSABLES)].filter(x => x.getClientRects().length);
                if (!liste.length) { e.preventDefault(); return; }
                const premier = liste[0], dernier = liste[liste.length - 1];
                if (e.shiftKey && document.activeElement === premier) { e.preventDefault(); dernier.focus(); }
                else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier.focus(); }
            }
        });
        if (champ) champ.addEventListener('input', () => { signaler(''); majBouton(); });
        // Le focus ne quitte jamais la fenêtre, même par un clic ailleurs.
        function garderFocus(e) {
            if (fini || voile.contains(e.target)) return;
            (champ || principal).focus({ preventScroll: true });
        }
        document.addEventListener('focusin', garderFocus, true);

        document.body.appendChild(voile);
        document.body.classList.add('dlg-ouvert');
        // Un message qui arrive pendant une fenêtre se range juste au-dessus d’elle
        // (sur téléphone, la fenêtre est posée en bas de l’écran).
        const mesurer = () => document.documentElement.style.setProperty('--dlg-hauteur', boite.offsetHeight + 'px');
        mesurer();
        if (window.ResizeObserver) { observateur = new ResizeObserver(mesurer); observateur.observe(boite); }
        majBouton();
        // Le focus se pose sur ce qu'il y a à remplir : le champ, sinon la
        // première commande du contenu sur mesure, sinon le bouton principal.
        const premierDuCorps = corps ? corps.querySelector(FOCUSABLES) : null;
        (champ || premierDuCorps || principal).focus({ preventScroll: true });
        if (champ && champ.value) champ.select();
    }

    function confirmer(o) {
        const c = options(o, { titre: 'Confirmer ?', confirmer: 'Confirmer', annuler: 'Annuler', danger: false });
        const attendu = c.saisie && c.saisie.attendu != null ? String(c.saisie.attendu) : null;
        return enFile((tenir) => monter({
            role: c.danger ? 'alertdialog' : 'dialog',
            titre: c.titre, message: c.message, icone: c.icone || (c.danger ? '⚠' : '?'),
            type: 'info', danger: !!c.danger,
            libelleValider: c.confirmer, libelleAnnuler: c.annuler, annule: false,
            champ: attendu == null ? null : {
                etiquette: (c.saisie && c.saisie.etiquette) || `Retape « ${attendu} » pour confirmer`,
                placeholder: attendu, valeur: ''
            },
            actif: attendu == null ? null : (v) => plier(v) === plier(attendu),
            resultat: (v) => (attendu == null || plier(v) === plier(attendu)) ? true : undefined
        }, tenir));
    }

    function demander(o) {
        const c = options(o, { titre: 'Ta réponse', confirmer: 'Valider', annuler: 'Annuler', valeur: '', type: 'text', obligatoire: false });
        return enFile((tenir) => monter({
            titre: c.titre, message: c.message, icone: c.icone || '✎', type: 'info',
            libelleValider: c.confirmer, libelleAnnuler: c.annuler, annule: null,
            champ: { etiquette: c.etiquette || c.titre, placeholder: c.placeholder, valeur: c.valeur },
            resultat: (v, erreur) => {
                const texte = String(v == null ? '' : v);
                if (c.obligatoire && !texte.trim()) { erreur('Ce champ ne peut pas rester vide.'); return undefined; }
                if (c.type === 'number' && texte.trim() !== '') {
                    const n = Number(texte.trim().replace(',', '.'));
                    if (!Number.isFinite(n)) { erreur('Entre un nombre (ex : 2 ou -1).'); return undefined; }
                    if (c.min != null && n < c.min) { erreur(`Au moins ${c.min}.`); return undefined; }
                    if (c.max != null && n > c.max) { erreur(`Au plus ${c.max}.`); return undefined; }
                }
                if (typeof c.valider === 'function') {
                    const msg = c.valider(texte);
                    if (msg) { erreur(msg); return undefined; }
                }
                return texte;
            }
        }, tenir));
    }

    function informer(o) {
        const c = options(o, { titre: 'Information', bouton: 'Compris', type: 'info' });
        const type = SCEAUX[c.type] ? c.type : 'info';
        return enFile((tenir) => monter({
            role: type === 'erreur' ? 'alertdialog' : 'dialog',
            titre: c.titre, message: c.message, icone: c.icone || SCEAUX[type], type,
            libelleValider: c.bouton, libelleAnnuler: null, annule: true,
            resultat: () => true
        }, tenir)).then(() => undefined);
    }

    /** Fenêtre au contenu libre. `corps(boite)` rend l'élément à poser ;
     *  `resultat(signaler)` rend la valeur à tenir, ou `undefined` pour rester
     *  ouverte en affichant une erreur. Échap et Annuler rendent `annule`. */
    function fenetre(o) {
        const c = options(o, { titre: 'Fenêtre', confirmer: 'Valider', annuler: 'Annuler', annule: null });
        return enFile((tenir) => monter({
            role: c.danger ? 'alertdialog' : 'dialog',
            titre: c.titre, message: c.message, icone: c.icone || '✦',
            type: SCEAUX[c.type] ? c.type : 'info', danger: !!c.danger, large: !!c.large,
            corps: typeof c.corps === 'function' ? c.corps : () => c.corps,
            libelleValider: c.confirmer, libelleAnnuler: c.annuler, annule: c.annule,
            resultat: (v, signaler) => (typeof c.resultat === 'function' ? c.resultat(signaler) : true)
        }, tenir));
    }

    /** Choisir une option dans une liste. Rend la `valeur` retenue, ou null.
     *  Les options désactivées restent visibles — savoir ce qu'on ne peut PAS
     *  prendre vaut mieux qu'une liste qui rétrécit sans explication. */
    function choisir(o) {
        const c = options(o, { titre: 'Ton choix', confirmer: 'Valider', annuler: 'Annuler' });
        const liste = (c.options || []).filter(Boolean);
        if (!liste.length) return Promise.resolve(null);
        const nom = 'dlg-choix-' + (numero + 1);
        let boite = null;
        const dispo = liste.filter(x => !x.desactive);
        const defaut = dispo.some(x => String(x.valeur) === String(c.valeur))
            ? String(c.valeur) : (dispo[0] ? String(dispo[0].valeur) : null);

        return fenetre({
            titre: c.titre, message: c.message, icone: c.icone || '✦',
            confirmer: c.confirmer, annuler: c.annuler, large: !!c.large, annule: null,
            corps() {
                boite = document.createElement('div');
                boite.setAttribute('role', 'radiogroup');
                if (c.titre) boite.setAttribute('aria-label', c.titre);
                boite.innerHTML = `<div class="dlg-choix">${liste.map((x, i) => {
                    const v = String(x.valeur);
                    return `<label class="dlg-choix-opt">
                        <input type="radio" name="${nom}" value="${esc(v)}"${x.desactive ? ' disabled' : ''}${v === defaut ? ' checked' : ''}>
                        <span class="dlg-choix-carte">
                            ${x.ico ? `<span class="dlg-choix-ico" aria-hidden="true">${esc(x.ico)}</span>` : ''}
                            <span class="dlg-choix-txt"><b>${esc(x.titre)}</b>${x.detail ? `<i>${esc(x.detail)}</i>` : ''}</span>
                            ${x.note ? `<span class="dlg-choix-note">${esc(x.note)}</span>` : ''}
                        </span></label>`;
                }).join('')}</div>`;
                return boite;
            },
            resultat(signaler) {
                const coche = boite && boite.querySelector('input:checked');
                if (!coche) { signaler('Choisis une option.'); return undefined; }
                const trouve = liste.find(x => String(x.valeur) === coche.value);
                return trouve ? trouve.valeur : coche.value;
            }
        });
    }

    window.Dialogue = {
        confirmer, demander, informer, choisir, fenetre,
        ouvert: () => !!document.querySelector('.dlg-voile:not(.sort)')
    };
})();
