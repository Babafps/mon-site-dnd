// =====================================================
// vitrine.js — la page d'accueil publique
//
// Ce que voit un visiteur avant d'avoir un compte : un mini combat à jouer, ce
// que fait la fiche, les appareils et les mentions légales. Le balisage vit dans
// index.html (lisible par les moteurs de recherche, affiché avant les scripts),
// le style dans style-vitrine.css ; ce fichier ne fait que rendre la page vivante.
// Qui la voit : le script de démarrage en décide (Demarrage.ecranVisiteur).
//
// Chargé en `async` juste après la vitrine : ses boutons répondent avant que
// le reste du site soit arrivé. Ce qui a besoin du reste attend `pret()`.
//
// Le combat est un exemple : rien n'est enregistré, et les dés sont tirés en
// JavaScript simple (pas de 3D) pour rester léger sur les petits ordinateurs.
// =====================================================
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);

    /** `fn` quand les scripts de la page sont là (auth.js, charger.js…). */
    function pret(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => fn(), { once: true });
        else fn();
    }

    /** Change d'écran. Avant auth.js, on bascule à la main les écrans du visiteur. */
    function aller(id) {
        if (typeof window.navTo === 'function') { window.navTo(id); return; }
        ['loading-screen', 'vitrine-screen', 'login-screen'].forEach(s => {
            const el = $(s);
            if (el) el.classList.toggle('hidden', s !== id);
        });
    }

    function versConnexion(onglet) {
        aller('login-screen');
        if (window.AuthEcran) window.AuthEcran.onglet(onglet);
        const suite = () => {
            if (window.AuthEcran) window.AuthEcran.onglet(onglet);
            const champ = $(onglet === 'inscription' ? 'signup-email' : 'signin-email');
            if (champ) champ.focus({ preventScroll: true });
        };
        if (window.AuthEcran && window.AuthEcran.pret) { suite(); return; }
        // Le formulaire est à l'écran, mais auth.js ne l'a pas encore branché : ses
        // boutons patientent, plutôt que d'avaler un clic sans rien faire.
        const boutons = ['btn-signin', 'btn-signup', 'btn-send-reset'].map($).filter(Boolean);
        boutons.forEach(b => { b.disabled = true; b.setAttribute('aria-busy', 'true'); });
        document.addEventListener('auth:pret', () => {
            boutons.forEach(b => { b.disabled = false; b.removeAttribute('aria-busy'); });
            suite();
        }, { once: true });
    }

    function versVitrine() {
        aller('vitrine-screen');
        window.scrollTo(0, 0);
        const titre = $('vit-titre');
        if (titre) titre.focus({ preventScroll: true });
    }

    // ---------- Le mini combat ----------
    // Trois héros d'exemple, avec les règles de base : bonus de maîtrise selon le
    // niveau, points de vie moyens par niveau, coup critique = dés doublés.
    const HEROS = {
        brom:   { classe: 'Barbare', arme: 'Grande hache', faces: 12, mod: 3, bonusDegats: 3, pvBase: 15, pvNiveau: 10, ca: 14 },
        elowen: { classe: 'Rôdeuse', arme: 'Arc long', faces: 8, mod: 3, bonusDegats: 3, pvBase: 12, pvNiveau: 8, ca: 14 },
        selene: { classe: 'Magicienne', arme: 'Trait de feu', faces: 10, mod: 3, bonusDegats: 0, pvBase: 8, pvNiveau: 6, ca: 12 }
    };
    const CA_MONSTRE = 13;
    let choisi = 'brom', niveau = 1, pvMax = 14, pv = 14, tours = 0;

    const de = (faces) => 1 + Math.floor(Math.random() * faces);
    const maitrise = () => 2 + Math.floor((niveau - 1) / 4);
    const attaque = () => HEROS[choisi].mod + maitrise();
    // Le trait de feu gagne un dé aux niveaux 5, 11 et 17 ; les guerriers et rôdeurs
    // gagnent une deuxième attaque au niveau 5.
    const nbDes = () => (choisi !== 'selene' ? 1 : niveau >= 17 ? 4 : niveau >= 11 ? 3 : niveau >= 5 ? 2 : 1);
    const nbAttaques = () => (choisi !== 'selene' && niveau >= 5 ? 2 : 1);

    function ecrire(id, texte) {
        const el = $(id);
        if (!el || el.textContent === String(texte)) return;
        el.textContent = texte;
        const rond = el.closest('.vit-rond');
        if (rond) { rond.classList.remove('bouge'); void rond.offsetWidth; rond.classList.add('bouge'); }
    }

    function majHeros() {
        const h = HEROS[choisi];
        ecrire('vit-classe', `${h.classe} de niveau ${niveau}`);
        ecrire('vit-niveau-val', niveau);
        ecrire('vit-pv', h.pvBase + h.pvNiveau * (niveau - 1));
        ecrire('vit-ca', h.ca);
        ecrire('vit-att', '+' + attaque());
        ecrire('vit-arme', `${h.arme} · ${nbDes()}d${h.faces}${h.bonusDegats ? '+' + h.bonusDegats : ''} dégâts${nbAttaques() > 1 ? ' · 2 attaques' : ''}`);
        const curseurNiveau = $('vit-niveau');
        curseurNiveau.style.setProperty('--rempli', (100 * (niveau - 1) / (curseurNiveau.max - 1)) + '%');
        document.querySelectorAll('.vit-jeton').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.heros === choisi)));
    }

    function majMonstre() {
        $('vit-pv-monstre').textContent = `${pv} / ${pvMax}`;
        $('vit-barre').style.width = (100 * pv / pvMax) + '%';
    }

    /** Un nouveau gobelin, plus solide quand le héros a du niveau. */
    function nouveauCombat(message) {
        pvMax = pv = 11 + 3 * niveau;
        tours = 0;
        $('vit-gobelin').classList.remove('vaincu', 'touche');
        $('vit-frapper').textContent = 'Frapper';
        document.querySelector('#vitrine-screen .vit-victoire').hidden = true;
        dire(message);
        majMonstre();
    }

    function dire(texte, critique) {
        const j = $('vit-journal');
        j.textContent = texte;
        j.classList.toggle('est-critique', !!critique);
    }

    /** Une attaque : renvoie les dégâts (0 si raté) et ce qu'il faut raconter. */
    function uneAttaque() {
        const h = HEROS[choisi], d20 = de(20), total = d20 + attaque();
        if (d20 === 1) return { degats: 0, texte: 'Dé 1 : échec critique, il ricane.' };
        if (d20 !== 20 && total < CA_MONSTRE) return { degats: 0, texte: `Dé ${d20} + ${attaque()} = ${total} : raté.` };
        const jets = nbDes() * (d20 === 20 ? 2 : 1);
        let degats = h.bonusDegats;
        for (let i = 0; i < jets; i++) degats += de(h.faces);
        const coup = d20 === 20 ? '20 naturel, coup critique !' : `Dé ${d20} + ${attaque()} = ${total} : touché,`;
        return { degats, critique: d20 === 20, texte: `${coup} ${degats} dégâts.` };
    }

    function frapper() {
        if (pv <= 0) { nouveauCombat('Un autre gobelin prend sa place.'); return; }
        tours++;
        const recit = [];
        let total = 0, critique = false;
        for (let i = 0; i < nbAttaques() && pv > 0; i++) {
            const a = uneAttaque();
            pv = Math.max(0, pv - a.degats);
            total += a.degats;
            critique = critique || !!a.critique;
            recit.push(a.texte);
        }
        majMonstre();
        const gob = $('vit-gobelin');
        gob.classList.remove('touche'); void gob.getBoundingClientRect();
        if (pv > 0) {
            if (total) gob.classList.add('touche');
            dire(recit.join(' '), critique);
            return;
        }
        gob.classList.add('vaincu');
        dire(`${recit.join(' ')} Gobelin à terre en ${tours} tour${tours > 1 ? 's' : ''} !`, true);
        $('vit-frapper').textContent = 'Encore un';
        document.querySelector('#vitrine-screen .vit-victoire').hidden = false;
    }

    document.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('[data-vitrine]');
        if (!b) return;
        switch (b.dataset.vitrine) {
            case 'inscription':
            case 'connexion':
                versConnexion(b.dataset.vitrine);
                break;
            case 'decouvrir':
                versVitrine();
                break;
            case 'heros':
                choisi = b.dataset.heros;
                majHeros();
                nouveauCombat('Changement de héros. Le gobelin revient.');
                break;
            case 'frapper':
                frapper();
                break;
            case 'regles':
                pret(() => { if (window.RulesPage) window.RulesPage.open('vitrine-screen'); });
                break;
        }
    });

    document.addEventListener('input', (e) => {
        if (e.target.id !== 'vit-niveau') return;
        niveau = Number(e.target.value);
        majHeros();
        nouveauCombat('Niveau changé : tout est recalculé.');
    });

    // Au retour arrière, le navigateur peut avoir gardé la position du curseur.
    const curseur = $('vit-niveau');
    if (curseur) { niveau = Number(curseur.value) || 1; majHeros(); nouveauCombat('Il te regarde. Il attend. À toi.'); }

    window.Vitrine = { versConnexion, versVitrine };
})();
