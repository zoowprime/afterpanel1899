// Poussière, étincelles, flammes et métal en fusion.
import * as THREE from 'three';

const BRUIT = `
  float h21( vec2 p ) { p = fract( p * vec2( 123.34, 345.45 ) ); p += dot( p, p + 34.345 ); return fract( p.x * p.y ); }
  float bruit( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( h21( i ), h21( i + vec2( 1, 0 ) ), f.x ), mix( h21( i + vec2( 0, 1 ) ), h21( i + vec2( 1, 1 ) ), f.x ), f.y ); }
  float fbm( vec2 p ) { float s = 0.0, a = 0.5; for ( int i = 0; i < 4; i ++ ) { s += a * bruit( p ); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;
const FIN = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** Réserve de grains : poussière (opaque, douce) ou étincelles (lumineuses). */
export class Grains {
  constructor(moteur, { max = 160, lumineux = false, gravite = -3, frein = 1.2, sol = -Infinity }) {
    Object.assign(this, { max, gravite, frein, sol, n: 0 });
    this.vie = new Float32Array(max); this.duree = new Float32Array(max).fill(1);
    this.v = new Float32Array(max * 3); this.t0 = new Float32Array(max); this.croit = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    this.p = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
    this.c = new THREE.BufferAttribute(new Float32Array(max * 4), 4);
    this.s = new THREE.BufferAttribute(new Float32Array(max), 1);
    g.setAttribute('position', this.p); g.setAttribute('teinte', this.c); g.setAttribute('taille', this.s);
    this.couleurs = new Float32Array(max * 4);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { haut: { value: 800 } }, transparent: true, depthWrite: false, blending: lumineux ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 teinte; attribute float taille; varying vec4 vC; uniform float haut;
        void main() { vC = teinte; vec4 m = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * m; gl_PointSize = taille * haut * projectionMatrix[1][1] / ( 2.0 * -m.z ); }`,
      fragmentShader: `varying vec4 vC; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; float a = ${lumineux ? 'pow( max( 0.0, 1.0 - d ), 1.6 )' : 'smoothstep( 1.0, 0.0, d )'}; gl_FragColor = vec4( vC.rgb, vC.a * a ); ${FIN} }`,
    });
    this.objet = new THREE.Points(g, this.mat);
    this.objet.frustumCulled = false; this.objet.renderOrder = 5;
    this.moteur = moteur;
    moteur.scene.add(this.objet); moteur.detruits.push(g, this.mat);
  }

  jeter(nombre, { ou, dispersion = 0.02, vitesse = [0, 0, 0], hasard = 1, duree = 0.8, taille = 0.02, croit = 0, couleur = [1, 1, 1], alpha = 1 }) {
    for (let k = 0; k < nombre; k += 1) {
      const i = this.n; this.n = (this.n + 1) % this.max;
      const r = () => Math.random() * 2 - 1;
      this.p.setXYZ(i, ou.x + r() * dispersion, ou.y + r() * dispersion, ou.z + r() * dispersion);
      for (let a = 0; a < 3; a += 1) this.v[i * 3 + a] = vitesse[a] + r() * hasard;
      this.duree[i] = duree * (0.6 + Math.random() * 0.8); this.vie[i] = this.duree[i];
      this.t0[i] = taille * (0.6 + Math.random() * 0.8); this.croit[i] = croit;
      this.couleurs.set([...couleur, alpha], i * 4);
    }
  }

  avancer(dt) {
    this.mat.uniforms.haut.value = this.moteur.renderer.domElement.height;
    const f = Math.exp(-this.frein * dt);
    for (let i = 0; i < this.max; i += 1) {
      if (this.vie[i] <= 0) { if (this.s.array[i]) this.s.array[i] = 0; continue; }
      this.vie[i] -= dt;
      const k = Math.max(0, this.vie[i] / this.duree[i]);
      this.v[i * 3 + 1] += this.gravite * dt;
      for (let a = 0; a < 3; a += 1) { this.v[i * 3 + a] *= f; this.p.array[i * 3 + a] += this.v[i * 3 + a] * dt; }
      if (this.p.array[i * 3 + 1] < this.sol) { this.p.array[i * 3 + 1] = this.sol; this.v[i * 3 + 1] *= -0.35; }
      this.s.array[i] = this.t0[i] * (1 + this.croit[i] * (1 - k));
      this.c.array.set([this.couleurs[i * 4], this.couleurs[i * 4 + 1], this.couleurs[i * 4 + 2], this.couleurs[i * 4 + 3] * k], i * 4);
    }
    this.p.needsUpdate = true; this.c.needsUpdate = true; this.s.needsUpdate = true;
  }
}

/** Flammes dans la bouche du four. */
export function flammes(moteur, geometrie) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, force: { value: 0.5 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 vP; uniform float t; uniform float force; ${BRUIT}
      void main() {
        float y = vP.y + 0.27; float haut = 0.10 + force * 0.46;
        vec2 q = vec2( vP.x * 7.0, y * 4.0 - t * ( 1.6 + force * 2.4 ) );
        float n = fbm( q + vec2( fbm( q * 1.7 - t ) * 1.3, 0.0 ) );
        float bord = 1.0 - smoothstep( 0.12, 0.27, abs( vP.x ) );
        float f = smoothstep( 0.0, 0.42, n * 1.25 * bord + 0.12 - y / haut * 0.62 );
        vec3 c = mix( vec3( 1.0, 0.13, 0.015 ), vec3( 1.0, 0.62, 0.16 ), smoothstep( 0.25, 0.95, f ) );
        c = mix( c, vec3( 1.0, 0.92, 0.72 ), smoothstep( 0.72, 1.0, force ) * smoothstep( 0.55, 1.0, f ) );
        gl_FragColor = vec4( c * f * ( 0.5 + force * 2.3 ), f );
        ${FIN}
      }`,
  });
  const m = new THREE.Mesh(geometrie, mat);
  m.renderOrder = 1;
  moteur.scene.add(m); moteur.detruits.push(geometrie, mat);
  return m;
}

/** Métal en fusion : blanc-jaune quand il est chaud, rouge sombre avec une peau d'oxyde en refroidissant. */
export function metal(moteur, { ecoulement = 0 } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, chaleur: { value: 1 }, ecoulement: { value: ecoulement } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vP; varying vec2 vUv; void main() { vUv = uv; vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec3 vP; varying vec2 vUv; uniform float t; uniform float chaleur; uniform float ecoulement; ${BRUIT}
      void main() {
        vec2 q = mix( vP.xz * 26.0 + vec2( t * 0.35, t * 0.22 ), vec2( vUv.x * 5.0, vUv.y * 5.0 + t * 9.0 ), ecoulement );
        float n = fbm( q + fbm( q * 0.8 + t * 0.3 ) * 1.6 );
        float peau = smoothstep( 0.40, 0.66, n + ( 1.0 - chaleur ) * 0.55 - 0.12 );
        vec3 vif = mix( vec3( 1.3, 0.12, 0.012 ), vec3( 4.6, 1.75, 0.34 ), smoothstep( 0.1, 1.0, chaleur ) );
        vec3 croute = mix( vec3( 0.05, 0.035, 0.03 ), vec3( 1.9, 0.38, 0.04 ), smoothstep( 0.25, 1.0, chaleur ) );
        gl_FragColor = vec4( mix( vif, croute, peau * ( 1.0 - ecoulement * 0.7 ) ), 1.0 );
        ${FIN}
      }`,
  });
  moteur.detruits.push(mat);
  return mat;
}

/** Halo lumineux doux, toujours face à la caméra. */
export function halo(moteur, taille, couleur) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { force: { value: 0 }, couleur: { value: new THREE.Vector3(...couleur) } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; vec4 m = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ); m.xy += position.xy; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec2 vUv; uniform float force; uniform vec3 couleur; void main() { float d = length( vUv - 0.5 ) * 2.0; float a = pow( max( 0.0, 1.0 - d ), 2.4 ); gl_FragColor = vec4( couleur * force * a, a ); ${FIN} }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(taille, taille), mat);
  m.renderOrder = 6; m.frustumCulled = false;
  moteur.scene.add(m); moteur.detruits.push(m.geometry, mat);
  return m;
}
