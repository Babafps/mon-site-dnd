// =====================================================
// regles-livre.js — les règles, rangées par situation de jeu
//
// Le document officiel suit l'ordre d'un manuel ; en pleine partie, on cherche
// « ce qui se passe en combat ». Ce module range les parties du document dans des
// chapitres et rend le tout sous une forme facile à lire. Il n'affiche rien :
// l'écran, c'est rules-page.js.
// =====================================================
(function () {
    'use strict';
    /** Un texte sans accents ni majuscules, pour comparer et chercher. */
    const plat = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'").replace(/œ/g, 'oe').toLowerCase();

    // ---------- Le rangement ----------
    // « *Nom » prend les sous-parties de Nom ; « =Nom » son introduction seule ; « Nom » prend la partie entière.
    const THEMES = [
        { id: 'combat', nom: 'En plein combat', sous: 'Qui joue, qui bouge, qui tape.',
          2024: ['*Combat', 'Actions'], 2014: ["L'ordre du combat", 'Actions au combat', 'Effectuer une attaque', 'Abri', 'Déplacement et position', 'Combat monté', 'Combat subaquatique'] },
        { id: 'degats', nom: 'Blessures, soins et repos', sous: 'Quand ça fait mal, et après.', 2024: ['*Dégâts et soins', 'Repos court', 'Repos long'], 2014: ['*Dégâts et soins', 'Repos'] },
        { id: 'des', nom: 'Lancer les dés', sous: 'Tests, sauvegardes, avantage.',
          2024: ['*Tests d20', 'Les six caractéristiques', 'Maîtrise', 'Rythme de jeu', "Les exceptions s'imposent sur la règle générale"],
          2014: ['=Utiliser les valeurs de caractéristique', 'Tests de caractéristique', 'Avantage et désavantage', 'Jets de sauvegarde', 'Bonus de maîtrise', 'Valeurs et modificateurs de caractéristique', 'Les caractéristiques, au cas par cas', 'Inspiration'] },
        { id: 'magie', nom: 'Lancer des sorts', sous: 'Emplacements, composantes, concentration.', 2024: ['*Incantation', 'Acquisition de sorts', 'Incantation en armure'], 2014: ['=Sorts', '*Lancer un sort', "*Qu'est-ce qu'un sort ?"] },
        { id: 'explorer', nom: 'Explorer et voyager', sous: 'La lumière, la chute, la route.',
          2024: ['*Exploration', 'Interactions sociales', 'Allure de voyage', 'Effets environnementaux'], 2014: ['Déplacement', "*L'environnement", 'Le passage du temps', 'Entre les aventures'] },
        { id: 'perso', nom: 'Son personnage', sous: 'Le créer, le faire monter de niveau.',
          2024: ['*Création de personnage', '*Origines des personnages', 'Description des dons'], 2014: ['=Au-delà du niveau 1', 'Progression des personnages', 'Multiclassage', 'Alignement', 'Langues', 'Historiques'] },
        { id: 'sac', nom: 'Ce qu’il y a dans le sac', sous: 'Armes, armures, objets magiques.', 2024: ['*Équipement', '*Objets magiques'], 2014: [] },
        { id: 'mj', nom: 'Derrière l’écran du MJ', sous: 'Pièges, poisons, rencontres, monstres.',
          2024: ['Rencontres de combat', 'Pièges', 'Poison', 'Malédictions et contagions magiques', 'Terreur et grand stress', "Conception d'historique", '*Monstres'],
          2014: ['*Annexe MdJ-C : Les plans d\'existence', '*Annexe MdJ-B : Panthéons historiques et mythologiques'] },
        { id: 'glossaire', nom: 'Le glossaire', sous: 'Tous les mots du jeu, de A à Z.', 2024: ['*Définitions des règles', 'Conventions relatives au glossaire'], 2014: [] }
    ];

    // Ce qu'on cherche sans arrêt en jouant : le mot affiché, puis la règle dans chaque édition.
    const RACCOURCIS = [
        ['Se mettre à couvert', 'Abri', 'Abri'], ['Sauter', 'Saut en longueur', 'Sauter'], ['Se reposer', 'Repos long', 'Repos'],
        ['Les tailles, de Très petite à Gigantesque', 'Cat. de taille de la créature', 'Taille des créatures'], ['Voir dans le noir', 'Vision et éclairage', 'Vision et éclairage'],
        ['Le prix d’un objet magique', 'Rareté et valeur des objets magiques', null]
    ];

    const livres = {};
    async function charger() {
        const ed = window.SRD.getEdition();
        if (livres[ed]) return livres[ed];
        const sections = await window.SRD.category('rules');
        const parNom = new Map(), pages = new Map(), ou = new Map(), place = new Map(), prises = new Set();
        (function note(l) { l.forEach(n => { const k = plat(n.name); if (!parNom.has(k)) parNom.set(k, n); note(n.children || []); }); })(sections);
        // Dans la partie voulue d'abord : « Actions », « Combat » existent aussi au glossaire.
        const trouver = (nom) => { const k = plat(nom); return sections.find(s => plat(s.name) === k) || sections.flatMap(s => s.children || []).find(s => plat(s.name) === k) || parNom.get(k); };
        const themes = THEMES.map(t => {
            const noeuds = (t[ed] || []).flatMap(nom => {
                const n = trouver(nom.replace(/^[*=]/, ''));
                if (!n) return [];
                // L'introduction d'une partie devient sa première page.
                const intro = (n.content || []).length ? [{ id: n.id, name: n.name.replace(/^Annexe .*? : /, ''), content: n.content, children: [], de: n }] : [];
                return nom[0] === '=' ? intro : nom[0] === '*' ? [...intro, ...(n.children || [])] : [n];
            });
            return { id: t.id, nom: t.nom, sous: t.sous, pages: noeuds.map(n => {
                let id = n.id, i = 2;
                while (pages.has(id)) id = n.id + '-' + i++;
                const p = { id, n, theme: t.id };
                pages.set(id, p);
                // Où se trouve chaque règle, par identifiant : pour y arriver depuis un favori ou un lien.
                (function dedans(x) { const ici = { p, x }; if (!ou.has(x.id)) ou.set(x.id, ici); place.set(x.de || x, ici); prises.add(x.de || x); (x.children || []).forEach(dedans); })(n);
                return p;
            }) };
        }).filter(t => t.pages.length);
        const lieu = (nom) => { const n = nom && parNom.get(plat(nom)); return n && place.get(n); };
        const raccourcis = RACCOURCIS.map(([nom, neuf, ancien]) => ({ nom, ou: lieu(ed === '2024' ? neuf : ancien) })).filter(r => r.ou);
        // Contrôle (console : ReglesLivre.perdues()) : aucune règle ne doit se perdre dans ce rangement.
        const perdues = [];
        (function v(l, chemin) { l.forEach(n => { if (!prises.has(n)) { if ((n.content || []).length && !/États/.test(chemin + n.name)) perdues.push(chemin + n.name); v(n.children || [], chemin + n.name + ' > '); } }); })(sections, '');
        return (livres[ed] = { ed, themes, pages, ou, raccourcis, perdues });
    }

    window.ReglesLivre = { charger, plat, perdues: async () => (await charger()).perdues };
})();
