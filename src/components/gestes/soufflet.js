// Le soufflet : pomper régulièrement pour garder le four dans la bonne chaleur.
import * as THREE from 'three';
import { V, borne, vers } from './moteur';
import { Grains, flammes, halo } from './effets';
import { sons } from './sons';

const DUREE = 17; const CHAUFFE = 4; // secondes ; la note ne compte qu'une fois le four chaud
const DEMI = 15; const PERTE = 13; const SOUFFLE = 14.5; // % perdu par seconde, % gagné par coup complet
const BOUCHE = { x: 0, z: 1.42, r: 0.27, y: 0.70 };

export default {
  titre: 'Le soufflet', modele: 'soufflet',
  consigne: 'Appuie pour baisser le soufflet, relâche pour le remplir. Garde la chaleur dans la zone claire.',
  aide: 'Un appui par seconde suffit. Au clavier : barre d’espace.',
  decor: { nom: 'four', feu: true, position: [0, -2.35, 2.12], cible: [0, 0, 0.93], cibleP: [0, 0, 1.0], champ: 51, champP: 66 },
  creer(m, ecran) {
    const { planche, cuir, main } = m.pieces;
    const S = new THREE.Group(); S.position.copy(V(0, -0.60, 0.665)); m.scene.add(S);
    const bas = new THREE.Mesh(planche.geometry, planche.material); bas.castShadow = true; bas.scale.set(1, 1, 1); bas.frustumCulled = false; S.add(bas);
    // La planche du haut pivote autour de la charnière, côté four.
    const charniere = new THREE.Group(); charniere.position.set(0, 0.03, -0.42); S.add(charniere);
    planche.position.set(0, 0, 0.42); main.position.set(0, 0, 0.42); charniere.add(planche, main);
    // Le cuir est un accordéon droit : on le penche en ramenant chaque point entre les deux planches.
    const g = cuir.geometry; const p0 = g.attributes.position.array.slice(); S.add(cuir); cuir.material.side = THREE.DoubleSide;
    const buse = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.05, 0.62, 20), new THREE.MeshStandardMaterial({ color: 0x2a2623, metalness: 0.9, roughness: 0.5 }));
    buse.rotation.x = -Math.PI / 2 - 0.05; buse.position.set(0, 0.03, -0.70); buse.castShadow = true; S.add(buse); m.detruits.push(buse.geometry, buse.material);

    const arche = new THREE.Shape(); arche.moveTo(-BOUCHE.r, -0.27); arche.lineTo(-BOUCHE.r, 0); arche.absarc(0, 0, BOUCHE.r, Math.PI, 0, true); arche.lineTo(BOUCHE.r, -0.27);
    const feux = [0.02, 0.22].map((dy) => { const f = flammes(m, new THREE.ShapeGeometry(arche, 24)); f.position.copy(V(BOUCHE.x, BOUCHE.y + dy, BOUCHE.z)); return f; });
    const lueur = halo(m, 2.0, [1, 0.36, 0.08]); lueur.position.copy(V(0, 0.45, 1.40));
    const lampe = new THREE.PointLight(0xff7a2a, 0, 5, 1.5); lampe.position.copy(V(0, 0.35, 1.45)); m.scene.add(lampe);
    const appoint = new THREE.PointLight(0xffe2c4, 2.4, 6, 1.6); appoint.position.copy(V(-0.4, -2.2, 2.2)); m.scene.add(appoint);
    m.ombre({ depuis: [-1.1, -0.3, 2.6], sur: [0, -0.6, 0.4], force: 1.1, couleur: 0xffe0c0, plans: [{ taille: [5, 3], position: [0, -1.0, 0.03], rotation: [-Math.PI / 2, 0, 0] }], opacite: 0.5, portee: 1.3 });
    const braises = new Grains(m, { max: 120, lumineux: true, gravite: 0.5, frein: 0.7 });
    const fumee = new Grains(m, { max: 50, gravite: 0.35, frein: 0.6 });

    let appuie = false; let ouvert = 1; let chaleur = 22; let t = 0; let zone = 62; let dedans = 0; let compte = 0; let fini = false; let air = 0;
    const seg = (i) => { const z = p0[i * 3 + 2]; const k = borne((0.42 - 0) === 0 ? 0 : (z + 0.42) / 0.86); return k; };
    const normales = { n: 0 };
    const poser = () => {
      const angle = 0.05 + ouvert * 0.33; charniere.rotation.x = -angle;
      const a = g.attributes.position.array;
      for (let i = 0; i < a.length / 3; i += 1) {
        const prof = p0[i * 3 + 2] + 0.42; const haut = Math.max(0.004, Math.sin(angle) * prof) + 0.018; const k = p0[i * 3 + 1];
        a[i * 3 + 1] = 0.014 + k * haut; const plie = 1 + (1 - ouvert) * 0.04 * Math.sin(k * Math.PI) * seg(i);
        a[i * 3] = p0[i * 3] * 0.985 * plie; a[i * 3 + 2] = -0.42 + prof * (1 - (1 - Math.cos(angle)) * k) * (0.985);
      }
      g.attributes.position.needsUpdate = true;
      normales.n += 1; if (normales.n % 3 === 0) g.computeVertexNormals();
    };
    poser(); g.computeVertexNormals();

    return {
      commencer() { ecran.texte('Pompe pour réveiller les braises.'); ecran.zone(zone - DEMI, zone + DEMI); },
      presser() { appuie = true; if (ouvert > 0.35 && !fini) sons.air(); },
      relacher() { appuie = false; },
      pas(dt, temps, etat) {
        const avant = ouvert;
        ouvert = appuie ? Math.max(0, ouvert - dt / 0.24) : Math.min(1, ouvert + dt / 0.42);
        const chasse = Math.max(0, avant - ouvert); air = vers(air, chasse > 0 ? 1 : 0, 9, dt);
        if (etat === 'jeu' && !fini) {
          t += dt; chaleur = borne(chaleur + chasse * SOUFFLE - PERTE * dt * (0.55 + chaleur / 130), 0, 100);
          if (t > CHAUFFE) zone = 62 + Math.sin((t - CHAUFFE) * 0.42) * 12; // la fonte demande plus ou moins de chaleur
          ecran.zone(zone - DEMI, zone + DEMI); ecran.repere(chaleur);
          const ecart = Math.abs(chaleur - zone); ecran.dansZone(ecart <= DEMI);
          if (t > CHAUFFE) { compte += dt; dedans += dt * (ecart <= DEMI ? 1 : Math.max(0, 0.75 - (ecart - DEMI) / 26)); }
          const reste = Math.ceil(DUREE - t);
          if (t > 0.8) ecran.texte(ecart <= DEMI ? `Bonne chaleur. Tiens encore ${reste} s.` : chaleur < zone ? `Trop froid : pompe. ${reste} s` : `Trop chaud : laisse retomber. ${reste} s`);
          if (t >= DUREE) { fini = true; const note = (dedans / compte) * 100; ecran.avis(note >= 80 ? 'Fonte parfaite' : note >= 35 ? 'Ça a fondu' : 'Mal fondu', note >= 80 ? 'bon' : note >= 35 ? '' : 'faux'); ecran.finir(note); }
        }
        poser();
        const f = chaleur / 100; m.feu = vers(m.feu, 0.12 + f * f * 1.5 + air * 0.25, 7, dt);
        for (const x of feux) { x.material.uniforms.t.value = temps + (x === feux[1] ? 7 : 0); x.material.uniforms.force.value = borne(f * 0.9 + air * 0.2); }
        lueur.material.uniforms.force.value = 0.05 + f * f * 0.75 + air * 0.08; lampe.intensity = 0.3 + f * 4.5;
        if (Math.random() < dt * (2 + f * 26 + air * 40)) braises.jeter(1, { ou: V((Math.random() - 0.5) * 0.36, 0.5, 1.25), vitesse: [0, 0.55 + f * 0.8, 0.55], hasard: 0.35, duree: 1.3, taille: 0.016, couleur: [2.4, 0.5, 0.04] });
        if (f > 0.75 && Math.random() < dt * 7) fumee.jeter(1, { ou: V(0, 0.45, 1.66), dispersion: 0.12, vitesse: [0, 0.4, 0.25], hasard: 0.12, duree: 2, taille: 0.25, croit: 2, couleur: [0.05, 0.04, 0.035], alpha: 0.2 });
        braises.avancer(dt); fumee.avancer(dt);
      },
    };
  },
};
