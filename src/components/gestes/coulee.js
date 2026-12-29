// La coulée : maintenir pour verser, relâcher au bon niveau, trois moules.
import * as THREE from 'three';
import { V, borne, doux, vers } from './moteur';
import { Grains, halo, metal } from './effets';
import { sons } from './sons';

const TABLE = 0.62; const ECART = 0.235; const MOULES = 3;
const [LARG, LONG, PROF] = [0.078, 0.165, 0.085]; // intérieur des moules du décor
const ZONE = [84, 99]; const TROP = 112;
const PENCHE = 0.98; const REPOS = 0.12;
const AXE = new THREE.Vector3(0, 0, 1);
const BEC = new THREE.Vector3(-0.146, 0.095, 0);

export default {
  titre: 'La coulée', modele: 'coulee',
  consigne: 'Garde le doigt appuyé pour verser l’acier. Relâche quand le niveau arrive dans la zone claire.',
  aide: 'Trois moules. Tu peux verser en plusieurs fois, mais pas en retirer. Au clavier : barre d’espace.',
  decor: { nom: 'coulee', feu: true, forceFeu: 0.35, position: [0, -1.12, 1.72], cible: [0, 0.10, 0.74], cibleP: [0, 0.08, 0.72], champ: 40, champP: 62 },
  creer(m, ecran) {
    const poche = new THREE.Group(); m.scene.add(poche); poche.add(m.pieces.poche);
    // La main tient le manche, qui roule dans le gant : elle suit la poche sans se retourner avec elle.
    const PRISE = new THREE.Vector3(0.034, 0.057, 0.385); const main = new THREE.Group(); m.pieces.main.position.copy(PRISE).negate(); main.add(m.pieces.main); m.scene.add(main);
    const chaud = metal(m);
    const bain = new THREE.Mesh(new THREE.CircleGeometry(0.093, 40), chaud); m.scene.add(bain); m.detruits.push(bain.geometry);
    const jetMat = metal(m, { ecoulement: 1 });
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.62, 1, 14, 1, true), jetMat); jet.frustumCulled = false; m.scene.add(jet); m.detruits.push(jet.geometry);
    const goutte = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), jetMat); m.scene.add(goutte); m.detruits.push(goutte.geometry);
    const lueur = halo(m, 0.85, [1, 0.42, 0.11]); const lampe = new THREE.PointLight(0xff8a35, 0, 2.5, 1.6); m.scene.add(lampe);
    const appoint = new THREE.PointLight(0xffe2c4, 1.8, 5, 1.6); appoint.position.copy(V(0.2, -1.1, 1.9)); m.scene.add(appoint);
    m.ombre({ depuis: [0.7, -1.0, 2.5], sur: [0, 0, TABLE], force: 1.1, couleur: 0xffe0c0, plans: [{ taille: [1.5, 0.74], position: [0, 0, TABLE], rotation: [-Math.PI / 2, 0, 0] }], opacite: 0.5, portee: 0.8 });
    const etincelles = new Grains(m, { max: 150, lumineux: true, gravite: -4, frein: 0.6, sol: TABLE + 0.01 });
    const vapeur = new Grains(m, { max: 50, gravite: 0.3, frein: 0.8 });

    // Le niveau dans chaque moule ; le bord avant du moule cache le métal quand il est bas.
    const cache = new THREE.MeshBasicMaterial({ colorWrite: false }); m.detruits.push(cache);
    const moules = Array.from({ length: MOULES }, (_, i) => {
      const x = (i - 1) * ECART; const mat = metal(m);
      const forme = new THREE.Shape(); const [a, b, r] = [1, 1, 0.14];
      forme.moveTo(-a + r, -b); forme.lineTo(a - r, -b); forme.quadraticCurveTo(a, -b, a, -b + r); forme.lineTo(a, b - r); forme.quadraticCurveTo(a, b, a - r, b); forme.lineTo(-a + r, b); forme.quadraticCurveTo(-a, b, -a, b - r); forme.lineTo(-a, -b + r); forme.quadraticCurveTo(-a, -b, -a + r, -b);
      const n = new THREE.Mesh(new THREE.ShapeGeometry(forme, 6), mat); n.rotation.x = -Math.PI / 2; n.visible = false; m.scene.add(n); m.detruits.push(n.geometry);
      const bord = new THREE.Mesh(new THREE.BoxGeometry((LARG + 0.022) * 2, PROF + 0.02, 0.022), cache); bord.position.copy(V(x, -LONG - 0.012, TABLE + PROF / 2 - 0.004)); bord.renderOrder = -3; m.scene.add(bord); m.detruits.push(bord.geometry);
      return { x, n, mat, niveau: 0, chaleur: 1, note: null };
    });

    let i = 0; let tenu = false; let verse = 0; let calme = 0; let x = moules[0].x; let attente = 0; let fini = false; let bruit = 0; let debit = 0;
    const HAUTEUR = TABLE + PROF + 0.17; const bec = new THREE.Vector3(); const monde = new THREE.Vector3();
    const etats = () => ecran.tours(moules.map((q) => (q.note === null ? null : q.note >= 80 ? 'bon' : q.note >= 35 ? 'moyen' : 'faux')));
    const valider = () => {
      const q = moules[i]; const v = q.niveau;
      q.note = Math.round(v <= ZONE[1] ? 100 - Math.max(0, ZONE[0] - v) * 5 : Math.max(10, 90 - (v - ZONE[1]) * 6));
      ecran.avis(q.note >= 80 ? 'Lingot parfait' : v > ZONE[1] ? 'Ça déborde' : 'Trop court', q.note >= 80 ? 'bon' : q.note >= 35 ? '' : 'faux');
      sons.gresille(); etats(); vapeur.jeter(10, { ou: V(q.x, 0, TABLE + PROF), dispersion: 0.09, vitesse: [0, 0.35, 0], hasard: 0.12, duree: 1.6, taille: 0.13, croit: 2, couleur: [0.22, 0.2, 0.18], alpha: 0.16 });
      tenu = false; calme = 0;
      if (i === MOULES - 1) { fini = true; ecran.texte('Les lingots refroidissent.'); ecran.finir(moules.reduce((a, b) => a + b.note, 0) / MOULES); } else { i += 1; attente = 0.75; ecran.repere(0); ecran.dansZone(false); ecran.texte(`Moule ${i + 1} sur ${MOULES}.`); }
    };

    etats();
    return {
      commencer() { ecran.zone(...ZONE); ecran.repere(0); ecran.texte('Moule 1 sur 3. Appuie pour verser.'); },
      presser() { tenu = !fini; },
      relacher() { tenu = false; },
      pas(dt, temps, etat) {
        attente = Math.max(0, attente - dt); const q = moules[i]; const appuie = tenu && attente <= 0;
        x = vers(x, q.x, 6, dt);
        verse = vers(verse, appuie && etat === 'jeu' ? 1 : 0, appuie ? 3.4 : 7, dt);
        const angle = REPOS * Math.sin(temps * 1.3) * 0.12 + doux(borne(verse)) * PENCHE;
        // La poche pivote autour de son bec : le jet tombe toujours au même endroit.
        bec.set(x, HAUTEUR + (fini ? 0.12 : 0) + attente * 0.05, 0.0);
        poche.rotation.z = angle; monde.copy(BEC).applyAxisAngle(AXE, angle); poche.position.copy(bec).sub(monde);
        main.position.set(0.05, 0.064, 0.52).applyAxisAngle(AXE, angle).add(poche.position); main.rotation.z = angle * 0.12;
        // Le bain reste horizontal dans la poche penchée.
        const fondBain = new THREE.Vector3(0.0 - doux(borne(verse)) * 0.045, 0.045 + doux(borne(verse)) * 0.012, 0).applyAxisAngle(AXE, angle);
        bain.position.copy(poche.position).add(fondBain); bain.rotation.set(-Math.PI / 2, 0, 0); bain.rotation.order = 'ZXY'; bain.rotation.z = angle * 0.72; bain.scale.set(1 - verse * 0.06, 1 - verse * 0.1, 1);

        debit = vers(debit, verse > 0.5 ? borne((verse - 0.5) * 2) : 0, verse > 0.5 ? 9 : 12, dt);
        const coule = debit > 0.04 && !fini;
        if (coule) {
          q.niveau = Math.min(TROP + 4, q.niveau + debit * dt * 44); calme = 0; bruit -= dt; if (bruit <= 0) { bruit = 0.12; sons.verse(); }
          if (etat === 'jeu') { ecran.repere(q.niveau / 1.0); ecran.dansZone(q.niveau >= ZONE[0] && q.niveau <= ZONE[1]); }
          if (Math.random() < dt * 42) etincelles.jeter(1, { ou: V(q.x, 0, TABLE + 0.02 + PROF * borne(q.niveau / 100)), vitesse: [0, 1.0, 0.1], hasard: 0.8, duree: 0.6, taille: 0.012, couleur: [2.8, 0.85, 0.1] });
          if (q.niveau > 101 && Math.random() < dt * 60) etincelles.jeter(2, { ou: V(q.x, -0.1, TABLE + PROF), dispersion: 0.07, vitesse: [0, 0.8, 0.4], hasard: 0.9, duree: 0.7, taille: 0.018, couleur: [2.6, 0.6, 0.05] });
          if (q.niveau >= TROP) valider();
        } else if (etat === 'jeu' && !fini && attente <= 0) {
          calme += dt; ecran.repere(q.niveau); ecran.dansZone(q.niveau >= ZONE[0] && q.niveau <= ZONE[1]);
          if (q.niveau >= ZONE[0] - 4 && calme > 0.35 && !appuie) valider();
          else if (q.niveau > 5 && calme > 0.35) ecran.texte('Encore un peu.');
        }
        const surface = TABLE + 0.012 + (PROF - 0.012) * borne(moules[i].niveau / 100, 0, 1.03);
        const debut = bec.y; const long = Math.max(0.01, debut - surface); const ep = 0.0135 * Math.sqrt(borne(debit)) * (1 + 0.06 * Math.sin(temps * 31));
        jet.visible = coule; goutte.visible = coule; jet.scale.set(ep, long, ep); jet.position.set(bec.x - 0.004, surface + long / 2, bec.z); goutte.position.set(bec.x + 0.002, bec.y, bec.z); goutte.scale.set(ep * 1.5, ep * 0.95, ep * 1.15);
        for (const s of moules) {
          s.n.visible = s.niveau > 1; if (!s.n.visible) continue;
          const k = borne(s.niveau / 100, 0, 1.03); s.n.position.copy(V(s.x, 0, TABLE + 0.012 + (PROF - 0.012) * k)); s.n.scale.set(LARG * (0.72 + 0.25 * k), LONG * (0.86 + 0.12 * k), 1);
          if (s.note !== null) s.chaleur = Math.max(0.12, s.chaleur - dt * 0.13); s.mat.uniforms.chaleur.value = s.chaleur; s.mat.uniforms.t.value = temps + s.x * 9;
        }
        chaud.uniforms.t.value = temps; jetMat.uniforms.t.value = temps;
        const chaleur = moules.reduce((a, s) => a + borne(s.niveau / 100) * s.chaleur, 0);
        m.feu = vers(m.feu, 0.10 + chaleur * 0.42 + (coule ? 0.45 : 0), 6, dt);
        lueur.position.copy(coule ? V(bec.x, 0, surface + 0.05) : bain.position); lueur.material.uniforms.force.value = coule ? 0.62 + 0.06 * Math.sin(temps * 27) : 0.26;
        lampe.position.copy(poche.position).add(new THREE.Vector3(-0.02, 0.18, 0.05)); lampe.intensity = 0.45 + (coule ? 0.5 : 0);
        etincelles.avancer(dt); vapeur.avancer(dt);
      },
    };
  },
};
