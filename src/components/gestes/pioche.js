// La pioche : maintenir pour lever l'outil, relâcher dans la bonne zone pour frapper la veine.
import * as THREE from 'three';
import { V, borne, doux, vers } from './moteur';
import { Grains } from './effets';
import { sons } from './sons';

const COUPS = 6;
const LEVEE_S = 1.15; // temps pour lever la pioche jusqu'en haut
const MARGE = 13; // demi-largeur de la bonne zone
const FRAPPE_S = 0.13; const RETOUR_S = 0.5;
const LEVE = -1.12; const TOUCHE = 0.52; // angles de l'outil
const POINTE = new THREE.Vector3(-0.30, 0.160, 0);
const BIAIS = -0.95; // l'outil frappe de la droite vers la gauche

export default {
  titre: 'Au fond de la galerie', modele: 'pioche',
  consigne: 'Garde le doigt appuyé pour lever la pioche. Relâche quand le repère est dans la zone claire.',
  aide: 'Six coups. Au clavier : barre d’espace.',
  decor: { nom: 'galerie', position: [0, -2.55, 1.45], cible: [0, 0, 1.25], champ: 46, champP: 58 },
  creer(m, ecran) {
    const { pioche, mains, bras } = m.pieces;
    const outil = new THREE.Group();
    outil.add(pioche, mains); m.scene.add(outil);
    // Chaque avant-bras part du poignet et vise un coude qui bouge peu.
    const poignet = (angle, haut) => new THREE.Vector3(-0.0355 * Math.cos(angle) + 0.052 * Math.sin(angle), haut - 0.004, 0.0355 * Math.sin(angle) + 0.052 * Math.cos(angle));
    const bras2 = new THREE.Mesh(bras.geometry, bras.material); bras2.castShadow = true; bras2.frustumCulled = false; m.scene.add(bras, bras2);
    const membres = [{ o: bras, local: poignet(1.15, -0.12), coude: V(0.62, -1.75, 0.62) }, { o: bras2, local: poignet(1.45, -0.46), coude: V(0.30, -1.95, 0.42) }];
    const versBas = new THREE.Vector3(0, -1, 0); const dir = new THREE.Vector3();
    m.ombre({ depuis: [-0.95, -1.5, 2.3], sur: [0.1, 0, 1.15], force: 1.1, couleur: 0xffe0c0, plans: [{ taille: [5, 3.4], position: [0, -0.02, 1.4] }] });
    const appoint = new THREE.PointLight(0xffe2c4, 2.2, 5, 1.6); appoint.position.copy(V(0.5, -1.9, 1.9)); m.scene.add(appoint);

    // Les blocs qui bouchent la cavité du décor.
    const blocs = []; const modeles = Object.keys(m.pieces).filter((k) => k.startsWith('bloc')).sort().map((k) => m.pieces[k]);
    const place = [[0, 0, 1.2], [-0.2, 0.05, 1.1], [0.2, 0.03, 1.15], [-0.08, 0.17, 1.05], [0.11, 0.18, 1], [-0.1, -0.15, 1.1], [0.1, -0.16, 1.05], [-0.35, -0.01, 0.95], [0.36, 0.0, 0.95], [-0.27, 0.17, 0.8], [0.28, 0.16, 0.8], [-0.27, -0.13, 0.8], [0.27, -0.13, 0.8], [0.01, 0.05, 0.85]];
    place.forEach(([x, z, k], i) => {
      const src = modeles[i % 7 === 2 ? 6 + (i % 4) : i % 6];
      const b = new THREE.Mesh(src.geometry, src.material);
      const base = V(x, i === 13 ? -0.27 : -0.10 - 0.05 * ((i * 7) % 3) / 2, 1.22 + z);
      b.position.copy(base); b.rotation.set(i * 1.7, i * 2.3, i * 0.9); b.scale.setScalar(1.75 * k); b.castShadow = true; b.frustumCulled = false;
      m.scene.add(b); blocs.push({ b, base, v: new THREE.Vector3(), w: new THREE.Vector3(), etat: 'tenu', secoue: 0 });
    });
    const eclats = []; let prochain = 0;
    for (let i = 0; i < 36; i += 1) {
      const src = i % 3 === 0 ? m.pieces[`eclat${i % 3}`] : modeles[i % 6];
      const e = new THREE.Mesh(src.geometry, src.material); e.visible = false; e.frustumCulled = false; e.scale.setScalar(i % 3 === 0 ? 0.6 : 0.16);
      m.scene.add(e); eclats.push({ e, v: new THREE.Vector3(), w: new THREE.Vector3() });
    }
    const poussiere = new Grains(m, { max: 90, gravite: -0.25, frein: 1.8 });
    const etincelles = new Grains(m, { max: 90, lumineux: true, gravite: -5, frein: 0.8, sol: 0.03 });

    let tenu = false; let phase = 'repos'; let t = 0; let force = 0; let zone = 68; let vise = V(0, -0.15, 1.25);
    const notes = [];
    const nouveau = () => {
      zone = 56 + Math.random() * 26;
      ecran.zone(zone - MARGE, zone + MARGE); ecran.repere(0); ecran.dansZone(false);
      const reste = blocs.filter((x) => x.etat === 'tenu');
      const cible = reste.sort((a, b) => a.b.position.x ** 2 + (a.b.position.y - 1.25) ** 2 - b.b.position.x ** 2 - (b.b.position.y - 1.25) ** 2)[0];
      vise = (cible?.base ?? V(0, -0.15, 1.22)).clone().add(new THREE.Vector3(0.02, 0.03, 0.07));
      ecran.texte(notes.length === COUPS - 1 ? 'Dernier coup.' : 'Appuie et garde appuyé.');
    };

    const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), BIAIS); const qz = new THREE.Quaternion(); const axeZ = new THREE.Vector3(0, 0, 1);
    const touche = new THREE.Vector3(); const p = new THREE.Vector3(); const montee = new THREE.Vector3(0.10, 0.13, 0.42);
    let leve = 0.35; // 0 = la pointe touche la veine, 1 = tout en haut
    const poser = () => {
      const a = TOUCHE + (LEVE - TOUCHE) * leve;
      qz.setFromAxisAngle(axeZ, TOUCHE);
      touche.copy(POINTE).applyQuaternion(qz).applyQuaternion(qy);
      p.copy(vise).sub(touche).addScaledVector(montee, leve); if (m.portrait) p.x -= 0.17 * leve;
      qz.setFromAxisAngle(axeZ, a);
      outil.position.copy(p); outil.quaternion.copy(qy).multiply(qz);
      for (const b of membres) {
        b.o.position.copy(b.local).applyQuaternion(outil.quaternion).add(p);
        b.o.quaternion.setFromUnitVectors(versBas, dir.copy(b.coude).sub(b.o.position).normalize());
      }
    };

    const casser = (note) => {
      const f = note / 100; const pt = vise.clone();
      m.secousse = 0.35 + f * 0.5; sons.coup(f);
      etincelles.jeter(8 + Math.round(f * 18), { ou: pt, vitesse: [0.5, 1.2, 1.6], hasard: 1.8, duree: 0.45, taille: 0.018, couleur: [2.4, 0.62, 0.06] });
      poussiere.jeter(10 + Math.round(f * 12), { ou: pt, dispersion: 0.12, vitesse: [0, 0.1, 0.5], hasard: 0.45, duree: 1.3, taille: 0.16, croit: 1.6, couleur: [0.10, 0.085, 0.07], alpha: 0.3 });
      for (let i = 0; i < 4 + f * 8; i += 1) {
        const x = eclats[prochain]; prochain = (prochain + 1) % eclats.length;
        x.e.visible = true; x.e.position.copy(pt).add(new THREE.Vector3((Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.16, 0.03));
        x.v.set((Math.random() - 0.4) * 1.8, 0.6 + Math.random() * 1.6, 0.6 + Math.random() * 1.4); x.w.set(Math.random() * 14, Math.random() * 14, Math.random() * 14);
      }
      // Un bon coup détache plus de blocs ; les derniers tombent au dernier coup s'il est réussi.
      const tenus = blocs.filter((x) => x.etat === 'tenu').sort((a, b) => a.base.distanceTo(vise) - b.base.distanceTo(vise));
      const combien = note >= 80 ? 3 : note >= 35 ? 2 : 1;
      tenus.slice(0, notes.length === COUPS && f > 0.7 ? 5 : combien).forEach((x, i) => {
        x.etat = 'tombe'; x.v.set((Math.random() - 0.5) * 0.7, 0.3 + Math.random() * 0.5, 0.75 + Math.random() * 0.5); x.w.set((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7); x.retard = i * 0.05;
      });
      tenus.slice(combien).forEach((x) => { x.secoue = 0.35 * f; });
      if (combien > 1) sons.eboulis();
    };

    ecran.tours(Array(COUPS).fill(null));
    poser();
    return {
      commencer: nouveau,
      presser() { tenu = true; },
      relacher() {
        tenu = false;
        if (phase !== 'leve') return;
        if (force < 12) { phase = 'repos'; return; } // appui trop bref : on ne compte pas le coup
        phase = 'frappe'; t = 0;
      },
      pas(dt, temps, etat) {
        t += dt;
        // Appuyer pendant que la pioche revient compte aussi : elle repart dès qu'elle est prête.
        if (phase === 'repos' && tenu && etat === 'jeu' && notes.length < COUPS) { phase = 'leve'; t = 0; }
        if (phase === 'leve') {
          const k = (t / LEVEE_S) % 2; force = (k < 1 ? k : 2 - k) * 100;
          ecran.repere(force); ecran.dansZone(Math.abs(force - zone) <= MARGE);
          leve = vers(leve, 0.35 + 0.65 * doux(force / 100), 16, dt);
        } else if (phase === 'frappe') {
          const k = borne(t / FRAPPE_S); this.depart ??= leve; leve = this.depart * (1 - k * k);
          if (k >= 1) {
            this.depart = undefined;
            const ecart = Math.abs(force - zone); const note = Math.round(ecart <= MARGE ? 100 - (ecart / MARGE) * 18 : Math.max(5, 78 - (ecart - MARGE) * 2.4));
            notes.push(note); casser(note);
            ecran.tours(Array.from({ length: COUPS }, (_, i) => (notes[i] === undefined ? null : notes[i] >= 80 ? 'bon' : notes[i] >= 35 ? 'moyen' : 'faux')));
            ecran.avis(note >= 80 ? 'En plein dedans' : note >= 35 ? 'Ça passe' : force < zone ? 'Trop mou' : 'Trop haut', note >= 80 ? 'bon' : note >= 35 ? '' : 'faux');
            phase = 'retour'; t = 0;
          }
        } else if (phase === 'retour') {
          if (t > 0.12) leve = vers(leve, 0.35, 7, dt);
          if (t > RETOUR_S + 0.12) {
            phase = 'repos';
            if (notes.length === COUPS) { ecran.texte('La veine a cédé.'); ecran.finir(notes.reduce((a, b) => a + b, 0) / COUPS); } else nouveau();
          }
        } else leve = vers(leve, 0.35 + Math.sin(temps * 1.4) * 0.018, 6, dt);
        poser();
        if (etat === 'pret') ecran.repere(0);

        for (const x of blocs) {
          if (x.etat === 'tenu') {
            x.secoue = Math.max(0, x.secoue - dt);
            x.b.position.copy(x.base); if (x.secoue) x.b.position.x += Math.sin(temps * 90 + x.base.y * 50) * 0.012 * x.secoue;
          } else if (x.etat === 'tombe') {
            if (x.retard > 0) { x.retard -= dt; continue; }
            x.v.y -= 9 * dt; x.b.position.addScaledVector(x.v, dt);
            x.b.rotation.x += x.w.x * dt; x.b.rotation.y += x.w.y * dt; x.b.rotation.z += x.w.z * dt;
            const sol = 0.1; if (x.b.position.y < sol) { x.b.position.y = sol; if (Math.abs(x.v.y) < 0.9) { x.etat = 'pose'; } else { x.v.y *= -0.25; x.v.x *= 0.5; x.v.z *= 0.5; x.w.multiplyScalar(0.4); poussiere.jeter(3, { ou: x.b.position, dispersion: 0.08, vitesse: [0, 0.1, 0], hasard: 0.3, duree: 0.9, taille: 0.14, croit: 1.4, couleur: [0.09, 0.075, 0.06], alpha: 0.22 }); } }
          }
        }
        for (const x of eclats) {
          if (!x.e.visible) continue;
          x.v.y -= 9 * dt; x.e.position.addScaledVector(x.v, dt); x.e.rotation.x += x.w.x * dt; x.e.rotation.y += x.w.y * dt;
          if (x.e.position.y < 0.03) x.e.visible = false;
        }
        poussiere.avancer(dt); etincelles.avancer(dt);
      },
    };
  },
};
