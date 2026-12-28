// Le tamis : secouer pour faire tomber le poussier, puis jeter les cailloux.
import * as THREE from 'three';
import { V, borne, vers } from './moteur';
import { Grains } from './effets';
import { sons } from './sons';

const TABLE = 0.86; const RAYON = 0.318; const HAUT = TABLE + 0.115;
const CHARBONS = 19; const CAILLOUX = 7; const TEMPS_TRI = 16; // secondes pour jeter les cailloux

function grille(m) {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  const c = cv.getContext('2d');
  c.strokeStyle = '#8d8478'; c.lineWidth = 9; c.beginPath(); c.moveTo(0, 16); c.lineTo(64, 16); c.moveTo(0, 48); c.lineTo(64, 48); c.stroke();
  c.strokeStyle = '#6f675d'; c.beginPath(); c.moveTo(16, 0); c.lineTo(16, 64); c.moveTo(48, 0); c.lineTo(48, 64); c.stroke();
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(15, 15); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: t, transparent: true, metalness: 0.7, roughness: 0.5, side: THREE.DoubleSide, depthWrite: false });
  m.detruits.push(t, mat);
  return mat;
}

export default {
  titre: 'La table de tri', modele: 'tamis', jauge: false,
  consigne: 'Glisse le doigt de gauche à droite pour secouer le tamis. Ensuite, touche les cailloux clairs pour les jeter.',
  aide: 'Laisse le charbon noir. Au clavier : flèches gauche et droite, puis la souris.',
  decor: { nom: 'tri', position: [0, -1.02, 2.02], cible: [0, 0.04, 0.91], cibleP: [0, 0.02, 0.88], champ: 42, champP: 66 },
  creer(m, ecran) {
    const tamis = new THREE.Group(); tamis.position.copy(V(0, 0, HAUT)); m.scene.add(tamis);
    tamis.add(m.pieces.cadre);
    const fond = new THREE.Mesh(new THREE.CircleGeometry(0.335, 48), grille(m)); fond.rotation.x = -Math.PI / 2; fond.position.y = 0.006; fond.receiveShadow = true; tamis.add(fond); m.detruits.push(fond.geometry);
    const gauche = m.pieces.main; const droite = new THREE.Mesh(gauche.geometry, gauche.material); droite.castShadow = true; droite.frustumCulled = false;
    gauche.position.set(-0.352, 0.066, 0.03); droite.position.set(0.352, 0.066, 0.03); droite.scale.x = -1; tamis.add(gauche, droite);
    const appoint = new THREE.PointLight(0xffe2c4, 3.4, 5, 1.6); appoint.position.copy(V(-0.2, -0.95, 2.1)); m.scene.add(appoint);
    m.ombre({ depuis: [-0.9, 0.5, 2.5], sur: [0, 0, TABLE], force: 1.1, couleur: 0xffe0c0, plans: [{ taille: [3.4, 1.7], position: [0, 0, TABLE + 0.002], rotation: [-Math.PI / 2, 0, 0] }], opacite: 0.5, portee: 0.8 });

    const noms = Object.keys(m.pieces).filter((k) => k.startsWith('bloc')).sort();
    const lots = [];
    for (let i = 0; i < CHARBONS + CAILLOUX; i += 1) {
      const pierre = i >= CHARBONS; const src = m.pieces[noms[pierre ? 6 + (i % 5) : i % 6]];
      // Un caillou reste sali par le poussier tant qu'on n'a pas secoué.
      const mat = pierre ? src.material.clone() : src.material; if (pierre) m.detruits.push(mat);
      const b = new THREE.Mesh(src.geometry, mat); b.castShadow = true; b.receiveShadow = true; b.frustumCulled = false;
      const k = 1.08 + Math.random() * 0.42; b.scale.setScalar(k); b.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const a = Math.random() * 6.28; const r = Math.sqrt(Math.random()) * 0.27;
      tamis.add(b); lots.push({ b, pierre, r: 0.043 * k, x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, h: 0, vh: 0, etat: 'la' });
    }
    // Poussier : petits grains qui passent à travers la grille.
    const N = 520; const grains = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.0085), new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 0.75 }), N);
    grains.frustumCulled = false; tamis.add(grains); m.detruits.push(grains, grains.geometry, grains.material);
    const g = Array.from({ length: N }, () => { const a = Math.random() * 6.28; const r = Math.sqrt(Math.random()) * 0.3; return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.012 + Math.random() * 0.04, r: Math.random() * 6, seuil: 0.04 + Math.random() * 0.92, v: 0 }; });
    const poussiere = new Grains(m, { max: 110, gravite: -0.5, frein: 1.5, sol: TABLE + 0.02 });

    const contacts = (n = 3) => {
      for (let it = 0; it < n; it += 1) {
        for (let i = 0; i < lots.length; i += 1) {
          const a = lots[i]; if (a.etat !== 'la') continue;
          for (let j = i + 1; j < lots.length; j += 1) {
            const b = lots[j]; if (b.etat !== 'la') continue;
            const dx = b.x - a.x; const dy = b.y - a.y; const min = (a.r + b.r) * 0.92; const d2 = dx * dx + dy * dy;
            if (d2 < min * min && d2 > 1e-9) { const d = Math.sqrt(d2); const e = (min - d) / 2 / d; a.x -= dx * e; a.y -= dy * e; b.x += dx * e; b.y += dy * e; }
          }
          const d = Math.hypot(a.x, a.y); const max = RAYON - a.r; if (d > max) { a.x *= max / d; a.y *= max / d; a.vx *= 0.3; a.vy *= 0.3; }
        }
      }
    };
    contacts(60);

    let phase = 'secoue'; let progres = 0; let cible = 0; let pos = 0; let vit = 0; let dernierX = null; let bruit = 0; let reste = TEMPS_TRI; let jetes = 0; let erreurs = 0;
    const o = new THREE.Object3D(); const teinte = new THREE.Color();
    const conclure = () => {
      if (phase === 'fin') return;
      phase = 'fin'; ecran.action(null);
      const oublies = CAILLOUX - jetes;
      ecran.texte(oublies ? `Il reste ${oublies} caillou${oublies > 1 ? 'x' : ''} dans le charbon.` : 'Du charbon bien propre.');
      ecran.finir((jetes / CAILLOUX) * 100 - erreurs * 9);
    };
    const trier = () => {
      phase = 'trie'; cible = 0; ecran.avis('Jette les cailloux'); ecran.texte(`Cailloux jetés : 0 sur ${CAILLOUX}`); ecran.repere(100);
      ecran.action({ nom: 'J’ai fini', faire: conclure });
    };
    const jeter = (x) => {
      x.etat = 'vole'; x.t = 0; x.de = x.b.getWorldPosition(new THREE.Vector3());
      const s = x.pierre ? 1 : -1; const loin = m.portrait ? 0.62 : 0.95;
      x.a = V(s * (loin + Math.random() * 0.12), 0.32 + Math.random() * 0.2, TABLE + 0.09); m.scene.attach(x.b);
      if (x.pierre) { jetes += 1; sons.caillou(); } else { erreurs += 1; sons.rate(); ecran.avis('C’était du charbon', 'faux'); }
      ecran.texte(`Cailloux jetés : ${jetes} sur ${CAILLOUX}`);
      if (jetes === CAILLOUX) ecran.plusTard(conclure, 450);
    };

    return {
      commencer() { ecran.texte('Secoue de gauche à droite.'); },
      presser(p) {
        if (phase === 'secoue') { dernierX = p.x; return; }
        if (phase !== 'trie' || p.clavier) return;
        // Le bloc le plus proche du doigt, avec de la marge pour les gros doigts.
        const c = m.canvas; let mieux = null; let dmin = 46;
        for (const x of lots) {
          if (x.etat !== 'la') continue;
          const e = m.ecran(x.b.getWorldPosition(new THREE.Vector3())); const d = Math.hypot((e.x - p.x) * c.clientWidth, (e.y - p.y) * c.clientHeight) - (x.pierre ? 6 : 0);
          if (d < dmin) { dmin = d; mieux = x; }
        }
        if (mieux) jeter(mieux);
      },
      bouger(p) {
        if (phase !== 'secoue') return;
        cible = borne((p.x - 0.5) * 0.42, -0.1, 0.1);
        if (dernierX !== null) progres = Math.min(1, progres + Math.min(0.05, Math.abs(p.x - dernierX) * (m.portrait ? 0.16 : 0.24)));
        dernierX = p.x;
      },
      relacher() { dernierX = null; if (phase === 'secoue') cible = 0; },
      pas(dt, temps, etat) {
        const avant = vit; const pp = pos;
        pos = vers(pos, cible, 18, dt); vit = (pos - pp) / Math.max(dt, 0.001); const acc = (vit - avant) / Math.max(dt, 0.001);
        tamis.position.x = pos; tamis.position.y = HAUT + Math.abs(vit) * 0.012; tamis.rotation.z = -vit * 0.035;
        const agit = borne(Math.abs(vit) / 0.9);
        bruit -= dt; if (agit > 0.25 && bruit <= 0) { bruit = 0.11; sons.tamis(agit); poussiere.jeter(4, { ou: tamis.position, dispersion: 0.22, vitesse: [vit * 0.3, -0.1, 0], hasard: 0.2, duree: 1.1, taille: 0.13, croit: 1.2, couleur: [0.05, 0.045, 0.04], alpha: 0.22 }); }
        if (phase === 'secoue' && etat === 'jeu') { ecran.repere(progres * 100); if (progres >= 1) trier(); }
        if (phase === 'trie' && etat === 'jeu') {
          reste -= dt; ecran.repere((reste / TEMPS_TRI) * 100);
          if (reste <= 0) conclure();
        }

        const frein = Math.exp(-5 * dt);
        for (const x of lots) {
          if (x.etat === 'la') {
            x.vx = (x.vx - acc * dt * 0.55 + (Math.random() - 0.5) * agit * 0.35) * frein; x.vy = (x.vy + (Math.random() - 0.5) * agit * 0.5) * frein;
            x.x += x.vx * dt; x.y += x.vy * dt; x.vh += (agit * Math.random() * 9 - 9.8 * (x.h > 0 ? 1 : 0)) * dt; x.h = Math.max(0, x.h + x.vh * dt); if (x.h === 0) x.vh = Math.max(0, x.vh);
            x.b.rotation.z -= x.vx * dt * 12; x.b.rotation.x += x.vy * dt * 12;
          } else if (x.etat === 'vole') {
            x.t = Math.min(1, x.t + dt / 0.42); x.b.position.lerpVectors(x.de, x.a, x.t); x.b.position.y += Math.sin(x.t * Math.PI) * 0.28; x.b.rotation.x += dt * 9; x.b.rotation.z += dt * 6;
            if (x.t >= 1) x.etat = 'pose';
          }
        }
        contacts();
        for (const x of lots) if (x.etat === 'la') x.b.position.set(x.x, x.r * 0.72 + x.h, x.y);
        const sale = 1 - progres; teinte.setRGB(1 - sale * 0.8, 1 - sale * 0.82, 1 - sale * 0.84);
        for (const x of lots) if (x.pierre) x.b.material.color.copy(teinte);
        for (let i = 0; i < N; i += 1) {
          const q = g[i];
          if (q.seuil < progres) { q.v += 5 * dt; q.y -= q.v * dt; } else { q.x = borne(q.x + (Math.random() - 0.5) * agit * 0.02, -0.3, 0.3); }
          o.position.set(q.x, q.y, q.z); o.rotation.set(q.r, q.r * 2, 0); o.scale.setScalar(q.y < -0.1 ? 0 : 1); o.updateMatrix(); grains.setMatrixAt(i, o.matrix);
        }
        grains.instanceMatrix.needsUpdate = true;
        poussiere.avancer(dt);
      },
    };
  },
};
