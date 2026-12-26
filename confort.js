// =====================================================
// confort.js — le mode nuit et le confort de lecture, côté menu ☰
//
// Les réglages eux-mêmes sont appliqués avant le premier affichage par le
// script de démarrage d'index.html (window.Demarrage) : ce module ne fait que
// câbler les commandes du menu. Il est chargé à la demande, à l'ouverture du
// menu (menu.js).
//
//   · Mode nuit : Clair, Sombre ou Auto (suit l'appareil, même quand il change) ;
//   · Taille du texte : petit, normal, grand, énorme (90 à 130 %) ;
//   · Police adaptée à la dyslexie (OpenDyslexic, servie en local).
//
// Tout est réglé PAR APPAREIL : un téléphone et un ordinateur n'ont pas les
// mêmes besoins. Les images générées (carte de héros, impression) ne changent pas.
// =====================================================
(function () {
    'use strict';

    const D = () => window.Demarrage;
    const LIBELLES = { clair: 'papier', sombre: 'cuir' };

    function majTheme() {
        if (!D()) return;
        const mode = D().modeTheme();
        document.querySelectorAll('[data-theme-mode]').forEach(b => {
            const on = b.dataset.themeMode === mode;
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-checked', on ? 'true' : 'false');
            b.tabIndex = on ? 0 : -1;
        });
        const aide = document.getElementById('menu-theme-hint');
        if (aide) {
            aide.textContent = mode === 'auto'
                ? 'Suit ton appareil : en ce moment, ' + (D().estSombre() ? LIBELLES.sombre : LIBELLES.clair) + '.'
                : 'Toujours en ' + LIBELLES[mode] + '.';
        }
    }

    function majConfort() {
        if (!D()) return;
        const t = D().tailleTexte();
        // Un ancien réglage (105, 120…) allume la taille la plus proche.
        const boutons = [...document.querySelectorAll('[data-taille]')];
        const ecart = (b) => Math.abs(b.dataset.taille - t);
        const proche = boutons.slice().sort((a, b) => ecart(a) - ecart(b))[0];
        boutons.forEach(b => {
            b.classList.toggle('is-on', b === proche);
            b.setAttribute('aria-checked', String(b === proche));
            b.tabIndex = b === proche ? 0 : -1;
        });
        const police = document.getElementById('confort-dyslexie');
        if (police) police.checked = D().dyslexie();
    }

    function maj() { majTheme(); majConfort(); }

    function brancher() {
        const poser = (b) => {
            if (!D()) return;
            if (b.dataset.themeMode) D().definirTheme(b.dataset.themeMode); else D().definirTexte(b.dataset.taille);
        };
        document.querySelectorAll('.menu-themes, .menu-tailles').forEach(groupe => {
            groupe.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) poser(b); });
            // Un groupe de boutons radio se parcourt aux flèches (ARIA APG).
            groupe.addEventListener('keydown', (e) => {
                const sens = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
                if (!sens) return;
                e.preventDefault();
                const boutons = [...groupe.querySelectorAll('button')];
                const i = boutons.findIndex(x => x.classList.contains('is-on'));
                const suivant = boutons[(i + sens + boutons.length) % boutons.length];
                poser(suivant);
                suivant.focus();
            });
        });

        const police = document.getElementById('confort-dyslexie');
        if (police && !police.dataset.branche) {
            police.dataset.branche = '1';
            police.addEventListener('change', () => { if (D()) D().definirDyslexie(police.checked); });
        }
    }

    document.addEventListener('theme:change', majTheme);
    document.addEventListener('confort:change', majConfort);

    brancher();
    maj();
    window.Confort = { maj };
})();
