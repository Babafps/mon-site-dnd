// =====================================================
// packs.js — partager ses créations en un seul fichier (« Mon contenu »)
//
// Exporter : on coche ce qu'on veut donner, on obtient un fichier.
// Importer : on ouvre le fichier d'un ami, on voit ce qu'il contient, on garde tout ou
// seulement une partie. Une création que l'on a déjà n'est jamais remplacée sans le dire.
// =====================================================
(function () {
    'use strict';
    const HB = () => window.SRD.homebrew;
    const esc = (s) => window.SRD.esc(s);
    const plat = (s) => window.SRD.fold(s);
    const ED = { '2014': '5e', '2024': '5.5e' };
    const PLURIEL = { classes: 'Classes', subclasses: 'Sous-classes', races: 'Races', subraces: 'Sous-races', backgrounds: 'Historiques', feats: 'Dons',
        spells: 'Sorts', 'magic-items': 'Objets magiques', equipment: 'Équipement', monsters: 'Monstres', conditions: 'États' };
    const dire = (t, ok) => { if (window.showAppToast) window.showAppToast(t, ok === false ? '#c0392b' : '#3d7a3d'); };
    const combien = (n) => `${n} contenu${n > 1 ? 's' : ''}`;

    /** La liste à cocher : `lignes` = [{ type, e, coche, dit }]. Rend { boite, choisies() }. */
    function liste(lignes, avant) {
        const boite = document.createElement('div');
        boite.className = 'bb pk';
        boite.innerHTML = `${avant || ''}<input type="search" class="pk-mot" placeholder="Un mot du nom" aria-label="Chercher dans la liste" autocomplete="off">
            <p class="pk-bilan"><span role="status"></span> <button type="button" class="bb-lien" data-tout="1">Tout cocher</button><button type="button" class="bb-lien" data-tout="">Tout décocher</button></p>
            <div class="pk-liste">${HB().TYPES.map(t => {
                const siennes = lignes.map((l, i) => Object.assign({ i }, l)).filter(l => l.type === t.id).sort((a, b) => a.e.name.localeCompare(b.e.name, 'fr'));
                return siennes.length ? `<section><label class="pk-groupe"><input type="checkbox" data-groupe> ${PLURIEL[t.id] || esc(t.label)} <small>${siennes.length}</small></label>${siennes.map(l =>
                    `<label class="pk-ligne" data-nom="${esc(plat(l.e.name))}"><input type="checkbox" data-i="${l.i}"${l.coche ? ' checked' : ''}> <span>${esc(l.e.name)}</span> <small>${[ED[l.e.edition], l.dit].filter(Boolean).join(', ')}</small></label>`).join('')}</section>` : '';
            }).join('')}</div>`;
        const cases = () => [...boite.querySelectorAll('[data-i]')], visibles = (dans) => [...dans.querySelectorAll('.pk-ligne:not([hidden]) [data-i]')];
        function bilan() {
            const n = cases().filter(c => c.checked).length;
            boite.querySelector('[role="status"]').textContent = n ? `${combien(n)} sur ${lignes.length}` : 'Rien de coché';
            boite.querySelectorAll('section').forEach(s => {
                const l = visibles(s), oui = l.filter(c => c.checked).length, g = s.querySelector('[data-groupe]');
                g.checked = !!l.length && oui === l.length;
                g.indeterminate = oui > 0 && oui < l.length;
                s.hidden = !l.length;
            });
        }
        boite.addEventListener('change', (e) => {
            if (e.target.matches('[data-groupe]')) visibles(e.target.closest('section')).forEach(c => { c.checked = e.target.checked; });
            // Une sous-classe ne sert à rien sans sa classe : elle part avec.
            cases().filter(c => c.checked).forEach(c => {
                const p = lignes[+c.dataset.i].e.parent, i = p ? lignes.findIndex(l => l.e.id === p) : -1;
                if (e.target.checked && i >= 0 && !lignes[i].garde) boite.querySelector(`[data-i="${i}"]`).checked = true;
            });
            bilan();
        });
        boite.querySelector('.pk-mot').addEventListener('input', (e) => {
            const m = plat(e.target.value.trim());
            boite.querySelectorAll('.pk-ligne').forEach(l => { l.hidden = !!m && !l.dataset.nom.includes(m); });
            bilan();
        });
        boite.querySelector('.pk-bilan').addEventListener('click', (e) => {
            const b = e.target.closest('[data-tout]'); if (!b) return;
            visibles(boite).forEach(c => { c.checked = !!b.dataset.tout; });
            bilan();
        });
        bilan();
        return { boite, choisies: () => cases().filter(c => c.checked).map(c => lignes[+c.dataset.i]) };
    }
    /** Range les lignes choisies par type, comme dans un fichier de « Mon contenu ». */
    const ranger = (lignes) => lignes.reduce((o, l) => { (o[l.type] = o[l.type] || []).push(l.e); return o; }, {});

    // ---------- Exporter ----------
    async function exporter() {
        const lignes = HB().TYPES.flatMap(t => HB().list(t.id).map(e => ({ type: t.id, e, coche: false })));
        if (!lignes.length) { dire('Tu n’as encore rien créé : il n’y a rien à exporter.', false); return; }
        let choix;
        const ok = await window.Dialogue.fenetre({
            titre: 'Exporter un pack', message: 'Coche ce que tu veux mettre dans le fichier. Tes amis l’ouvriront avec « Importer un pack ».', icone: '',
            confirmer: 'Créer le fichier', annuler: 'Annuler', large: true, annule: null,
            corps() { choix = liste(lignes, '<label class="pk-champ">Nom du pack <input type="text" data-nom-pack maxlength="60" placeholder="Les sorts de la table du jeudi"></label>'); return choix.boite; },
            resultat(signaler) { const l = choix.choisies(); if (!l.length) { signaler('Coche au moins un contenu.'); return undefined; } return { l, nom: choix.boite.querySelector('[data-nom-pack]').value.trim() }; }
        });
        if (!ok) return;
        const texte = JSON.stringify({ format: 'bones-and-blades/homebrew', version: 1, nom: ok.nom, exported: new Date().toISOString(), content: ranger(ok.l) }, null, 1);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
        a.download = `pack-${plat(ok.nom || 'mon contenu').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}.json`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        dire(`Pack créé : ${combien(ok.l.length)}. Le fichier est dans tes téléchargements.`);
    }

    // ---------- Importer ----------
    const pareil = (a, b) => { const net = (e) => JSON.stringify(Object.keys(e).filter(k => !['source', '_type'].includes(k)).sort().map(k => [k, e[k]])); return net(a) === net(b); };
    /** Rend { cat, ed } (la rubrique et l'édition où aller voir) si quelque chose a été ajouté, sinon null. */
    async function importer(texte) {
        let data, contenu;
        try { data = JSON.parse(texte); contenu = (data && data.content) || data; } catch (e) { contenu = null; }
        const lignes = !contenu || typeof contenu !== 'object' ? [] : HB().TYPES.flatMap(t => (Array.isArray(contenu[t.id]) ? contenu[t.id] : []).filter(e => e && typeof e === 'object' && e.name).map(e => {
            e.name = String(e.name);
            const mien = e.id && HB().get(t.id, e.id), meme = mien && pareil(mien, e);
            return { type: t.id, e, garde: !!mien, coche: !mien, dit: !mien ? '' : meme ? 'tu l’as déjà' : 'remplacera ta version' };
        }));
        if (!lignes.length) { await window.Dialogue.informer({ titre: 'Import impossible', type: 'erreur', message: 'Ce fichier n’est pas un pack de Bones & Blades.' }); return null; }
        const sans = lignes.filter(l => !ED[l.e.edition]).length, lue = window.SRD.getEdition();
        const edition = sans ? `<fieldset class="pk-champ"><legend>${sans > 1 ? `${sans} contenus ne disent pas` : 'Un contenu ne dit pas'} pour quelles règles ${sans > 1 ? 'ils sont faits' : 'il est fait'} :</legend>${[['2014', '5e'], ['2024', '5.5e'], ['', 'Les deux']].map(([v, n]) =>
            `<label><input type="radio" name="pk-ed" value="${v}"${v === lue ? ' checked' : ''}> ${n}</label>`).join('')}</fieldset>` : '';
        let choix;
        const ok = await window.Dialogue.fenetre({
            titre: data.nom ? `Importer « ${String(data.nom).slice(0, 60)} »` : 'Importer un pack', message: 'Tout est coché : valide pour tout prendre, ou décoche ce que tu ne veux pas.'
                + (lignes.some(l => l.garde) ? ' Ce que tu as déjà est décoché.' : ''), icone: '',
            confirmer: 'Importer', annuler: 'Annuler', large: true, annule: null,
            corps() { choix = liste(lignes, edition); return choix.boite; },
            resultat(signaler) { const l = choix.choisies(); if (!l.length) { signaler('Coche au moins un contenu.'); return undefined; } return { l, ed: (choix.boite.querySelector('[name="pk-ed"]:checked') || {}).value || '' }; }
        });
        if (!ok) return null;
        try {
            const r = HB().importText(JSON.stringify({ content: ranger(ok.l) }), 'merge', ok.ed);
            dire(`Pack importé : ${combien(r.added)} en plus${r.replaced ? `, ${r.replaced} mis à jour` : ''}.`);
            const lues = ok.l.map(l => ED[l.e.edition] ? l.e.edition : ok.ed), ici = window.SRD.getEdition();
            return { cat: HB().TYPES.find(t => t.id === ok.l[0].type).cat, ed: lues.some(e => !e || e === ici) ? ici : lues[0] };
        } catch (e) { dire(e.message, false); return null; }
    }
    /** Le bouton « Importer un pack » : on choisit le fichier, sans changer d'écran. */
    function choisir() {
        return new Promise((tenir) => {
            const champ = document.createElement('input');
            champ.type = 'file';
            champ.accept = 'application/json,.json';
            champ.addEventListener('change', async () => tenir(champ.files[0] ? importer(await champ.files[0].text()) : null));
            champ.addEventListener('cancel', () => tenir(null));
            champ.click();
        });
    }

    window.Packs = { exporter, importer, choisir };
})();
