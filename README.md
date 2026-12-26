# Bones & Blades

Application web de fiches de personnage pour Dungeons & Dragons 5e, avec base de
règles française intégrée. Compatible avec la 5<sup>e</sup> édition.

Application monopage en **JavaScript/CSS/HTML pur — aucun build, aucun npm**,
installable comme PWA. Comptes et synchronisation par Supabase.

## Lancer en local

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Puis ouvrir <http://localhost:8123/>.

Un double-clic sur `index.html` ne suffit pas : en ouverture fichier (`file://`),
les modules ES ne se chargent pas et les dés 3D comme la base de règles restent
inertes.

## Ce que contient le projet

| Dossier | Contenu |
|---|---|
| *(racine)* | L'application : `index.html`, `script.js` (fiche + accueil), `auth.js` (Supabase), `calcul.js` (moteur de calcul : chaque total en sources nommées), `toasts.js` (messages sur parchemin), `charger.js` (modules chargés à la demande, chacun avec sa feuille `style-*.css` : le premier chargement de la fiche ne porte que l'essentiel) + `dialogues.js` (confirmer, demander, informer), `confort.js` (mode nuit et confort de lecture), `coffre.js` (cache IndexedDB propre à l'appareil), `seance.js` (prochaine séance d'un personnage), `srd-data.js` (accès aux règles + contenu personnel), `rules-page.js` (écran Règles), `homebrew.js` (éditeur de contenu personnel), `pj-tutorial.js` (assistant de création), `hero-card.js` + `hero-card-styles.js` (carte de héros à partager et ses styles, en image ou en vidéo), `print-sheet.js` + `impression-suite.js` (fiche officielle imprimée et ses pages de suite), `cartes-sorts.js` (cartes de sorts à imprimer), `effets.js` (effets de dés et voiles d'état), `exploits.js` + `exploits-suivi.js` + `secrets.js` + `secrets-monde.js` + `secrets-plus.js` + `secrets-absurdes.js` (trophées du compte, défi du mois et petits secrets), `trophees.js` (salle des trophées), `parrainage.js` (inviter un ami), `cimetiere.js` (cimetière des héros), `vitrine.js` (page d'accueil publique des visiteurs), `des3d.js` (moteur de dés 3D, partagé par la fiche et la vitrine)… |
| `data/srd/` | La base de règles générée — règles générales et états. Tout le reste (classes, races, sorts, équipement, monstres…) est apporté par les joueurs (« Mon contenu »). Voir son `README.md`. |
| `tools/srd/` | Les scripts Python qui régénèrent `data/srd/` depuis le PDF officiel. |
| `docs/` | Migrations Supabase, guides de configuration (`boutique-stripe.md`, `connexion-oauth.md`) et requêtes de vérification. |
| `IMG/vitrine/` | Les images de la vitrine et de l'aperçu de partage, générées par `tests/outils/vitrine-images.js` (`npm run vitrine:images`). |
| `lib/dice-box/` | Moteur de dés 3D, servi en local (un Web Worker ne peut pas venir d'un autre domaine). |
| `fonts/` | La police OpenDyslexic (option « Police adaptée à la dyslexie » du menu), servie en local avec sa licence (`fonts/OFL.txt`), et la police manuscrite Caveat de la fiche imprimée, avec la sienne (`fonts/Caveat-OFL.txt`). |
| `tests/` | Tests de bout en bout (Playwright), isolés : leur propre `package.json`, Supabase simulé, rien de chargé par le site. Voir `tests/LISEZMOI.md`. `npm run mesure -- apres` mesure le premier chargement d'une fiche (mobile, 4G lente) et le compare à `tests/mesure/resultats/avant.json`. |

## Configuration

**Supabase** — l'URL et la clé sont en tête de `auth.js`. La clé est de type
`publishable`, prévue pour être publique : ce sont les politiques **Row Level
Security** qui protègent les données, pas la clé. Vérifie qu'elles sont actives
sur `characters` et `character_data`.

La migration `docs/Archivage et ordre des personnages.sql` est **facultative** :
sans elle, l'archivage et l'ordre des personnages restent locaux au navigateur.

La migration `docs/corbeille.sql` installe la **corbeille des personnages**
(30 jours, avec l'abonnement), imposée par la base : sans elle, supprimer un
personnage reste définitif, après avoir retapé son nom.

La migration `docs/admin.sql` installe l'**outil d'administration des droits**
(menu ☰ → Compte & abonnement) : une adresse e-mail, et les options payantes
de ce compte s'accordent ou se retirent sans passer par Stripe. Seuls les
comptes inscrits dans la table `admins` le voient, et la base refuse tous les
autres.

La migration `docs/parrainage.sql` installe le **parrainage** (menu ☰ →
Trophées & communauté) : un code par compte, un parrain par filleul, validé
quand le filleul a confirmé son adresse et créé son premier personnage. Pour que
le lien de parrainage survive au mail de confirmation, ajoute l'adresse du site
aux **Redirect URLs** de Supabase (Authentication → URL Configuration).

La migration `docs/cimetiere.sql` installe le **cimetière des héros** : les
tombes, leur lien secret, les signalements et la modération, et le seau de
stockage `tombes` pour les portraits (privé, 200 Ko par portrait). À exécuter
après `docs/admin.sql`. Sans ces deux migrations, les écrans correspondants
affichent simplement « pas encore ouvert ».

**Boutique** — les prix, les liens de paiement Stripe et le lien du portail client
se collent dans `pricing.js` (`CATALOGUE`, `PORTAL_URL`) ; tant qu'un lien manque,
son bouton reste sur « Bientôt ». Chaque produit Stripe porte la métadonnée
`product_key`, seule chose que lit la fonction `stripe-webhook`. Pas à pas, du mode
test au réel : `docs/boutique-stripe.md`. La corbeille est comprise dans
l'abonnement ; `docs/verifications-lot9.sql` (lecture seule) le vérifie dans la base.

**Connexion Discord et Google** — chaque bouton n'apparaît que si son fournisseur
est activé dans Supabase. Configuration : `docs/connexion-oauth.md`.

**Vitrine et référencement** — un visiteur qui n'a jamais eu de compte sur
l'appareil voit d'abord la vitrine ; un joueur déjà venu va droit à la connexion.
Les balises de référencement et d'aperçu de partage (`index.html`) sont écrites pour
`https://babafps.github.io/mon-site-dnd/` : à changer si le site change de domaine.

## Régénérer la base de règles

La page Règles propose deux éditions, chacune tirée du PDF officiel français de
Wizards of the Coast : **2014** (SRD 5.1, `data/srd/2014/fr/`) et **2024**
(SRD 5.2.1, `data/srd/2024/fr/`). L'édition choisie vaut pour tout le site ;
sans choix enregistré, c'est la 2024.

### Édition 2024 (SRD 5.2.1)

```bash
pip install pymupdf
python tools/srd/build_2024.py
```

Le PDF est téléchargé une fois dans `tools/srd/cache/` (ou passé par `--pdf`).
Le script signale toute anomalie d'extraction par `!!` et échoue dans ce cas.

### Édition 2014 (SRD 5.1)

```bash
cd tools/srd
python extract_lines.py     # PDF officiel -> lines.jsonl
python build_spells.py      # puis monsters, items, equipment, conditions, rules, chars
python build_index.py       # index de recherche
```

Les scripts retéléchargent seuls le PDF et les données de référence. Chacun
**valide sa sortie** et signale titres non localisés, appariements ambigus et
incohérences. Détails dans `data/srd/README.md`.

## Licence et attribution

Le contenu de `data/srd/` provient du **System Reference Document 5.1** (2014) et
du **System Reference Document 5.2.1** (2024), versions françaises officielles de
Wizards of the Coast, distribués sous
[Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
Toute redistribution doit conserver ces mentions :

> This work includes material from the System Reference Document 5.1
> ("SRD 5.1") by Wizards of the Coast LLC, licensed under the Creative Commons
> Attribution 4.0 International License.

> Cette œuvre inclut du matériel issu du System Reference Document 5.2.1
> (« SRD 5.2.1 ») de Wizards of the Coast LLC, disponible à l’adresse
> https://www.dndbeyond.com/srd. Le SRD 5.2.1 est régi par la Licence Creative
> Commons Attribution 4.0 International, disponible à l’adresse
> https://creativecommons.org/licenses/by/4.0/legalcode.

La déclaration 5.2.1 ci-dessus est recopiée **mot pour mot** de la page
« Informations légales » du PDF français officiel
(`FR_SRD_CC_v5.2.1.pdf`, celui que télécharge `tools/srd/srd52_pdf.py`) : c’est la
traduction publiée par Wizards, pas une traduction du projet. Le même document
demande de **n’ajouter aucune autre attribution** à Wizards of the Coast, tout en
autorisant la mention « compatible avec la cinquième édition ».

Le site l’affiche sous chaque fiche de règle, au pied de la page Règles, dans les
mentions légales, sur l’impression et sur les cartes de sorts (`edition.js`, seul endroit où ce texte est
écrit).

Ce projet n'est **pas** un produit officiel Dungeons & Dragons et n'est ni
approuvé ni soutenu par Wizards of the Coast.

La police **OpenDyslexic** (`fonts/`) est distribuée sous licence SIL Open Font
License 1.1 ; son texte complet est dans `fonts/OFL.txt`.

La police **Caveat** (`fonts/Caveat-Regular.woff2`, `fonts/Caveat-Bold.woff2`), qui
donne son écriture manuscrite à la fiche imprimée, est distribuée sous licence SIL
Open Font License 1.1 (Copyright 2014 The Caveat Project Authors) ; son texte
complet est dans `fonts/Caveat-OFL.txt`.

Le code de l'application n'a pas encore de licence explicite — sans mention, il
reste sous droit d'auteur exclusif. Ajoute un fichier `LICENSE` (MIT par
exemple) si tu souhaites autoriser sa réutilisation.
