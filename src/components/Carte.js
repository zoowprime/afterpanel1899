'use client';
import 'leaflet/dist/leaflet.css';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, describePoint, DOMAINES, inOutline, isPrinted, MAP_ICONS } from '@/lib/carte';
import { addBackground, alertElement, iconOf, mapGeometry, markerElement } from './carteLeaflet';
import { CarteFond, LieuForm, NomForm, PointForm } from './CarteForms';
import Icon from './Icon';
import MapIcon from './MapIcon';
import { useAction } from './useAction';

const API = '/api/carte';

const catOf = (p) => MAP_ICONS[iconOf(p)]?.cat ?? null;
const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export default function Carte({ places, pins, alerts, calls, companies, fond, enJeu, isStaff, isModerator }) {
  const { run, busy, toastEl, setToast } = useAction();
  const box = useRef(null);
  const frame = useRef(null);
  const [ctx, setCtx] = useState(null); // { L, map, h } une fois Leaflet prêt
  const [center, setCenter] = useState({ x: 0.5, y: 0.5 });
  const [filter, setFilter] = useState(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null); // { type: 'place' | 'pin', id }
  const [mode, setMode] = useState(null); // { type: 'company', id } | { type: 'place' } | { type: 'trace', id, pts }
  const [form, setForm] = useState(null); // fenêtre ouverte
  const [moving, setMoving] = useState(false); // le staff déplace les icônes et les noms
  const [tools, setTools] = useState(false);

  const { size, width, height, pos, fromLatLng } = useMemo(() => mapGeometry(fond), [fond]);

  const counties = useMemo(() => places.filter((p) => p.kind === 'comte'), [places]);
  const zone = counties.find((c) => inOutline(c.outline, center.x, center.y)) ?? null;
  const selected = sel && (sel.type === 'pin' ? pins : places).find((p) => p.id === sel.id);
  const destination = pins.find((p) => p.kind === 'destination');

  // La carte prend toute la place qui reste sous l'en-tête.
  useEffect(() => {
    const el = frame.current;
    const fit = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const under = parseFloat(getComputedStyle(document.body).paddingBottom) || 0;
      el.style.setProperty('--hors-carte', `${Math.round(top + under)}px`);
    };
    fit();
    window.addEventListener('resize', fit);
    const ro = new ResizeObserver(fit); // un bandeau (coma, médecins) peut arriver ou partir au-dessus de la carte
    ro.observe(document.body);
    return () => { window.removeEventListener('resize', fit); ro.disconnect(); };
  }, []);

  // ---------- Création de la carte ----------
  useEffect(() => {
    let map;
    let dead = false;
    import('leaflet').then(({ default: L }) => {
      if (dead) return;
      const bounds = L.latLngBounds([-height, 0], [0, width]);
      map = L.map(box.current, {
        crs: L.CRS.Simple, zoomControl: false, attributionControl: false, zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 110,
        maxZoom: 6, maxBounds: bounds.pad(0.35), maxBoundsViscosity: 0.8,
      });
      addBackground(L, map, fond, bounds);
      const limits = () => {
        map.invalidateSize({ animate: false });
        map.setMinZoom(-4);
        const z = map.getBoundsZoom(bounds);
        map.setMinZoom(z);
        return z;
      };
      // Vue de départ : à mi-chemin entre « toute la carte » et « écran rempli ».
      const startZoom = () => Math.max(0.5, (map.getBoundsZoom(bounds, true) - map.getMinZoom()) / 2);
      const sync = () => {
        const z = map.getZoom();
        const root = map.getContainer();
        root.style.setProperty('--ville', `${Math.max(12, Math.min(26, 13 + z * 3)).toFixed(1)}px`);
        root.style.setProperty('--comte', `${Math.max(15, Math.min(62, 20 + z * 11)).toFixed(1)}px`);
        root.style.setProperty('--domaine', `${Math.max(12, Math.min(40, 3 * 2 ** z)).toFixed(1)}px`);
        root.classList.toggle('domaines-lisibles', z >= 1.25);
        root.classList.toggle('loin', z < 1.75);
        root.classList.toggle('comtes-lisibles', z >= 1);
        root.classList.toggle('villes-lisibles', z >= 2);
        const c = map.getCenter();
        setCenter(fromLatLng(c));
      };
      map.on('moveend zoomend', sync);
      map.setView(bounds.getCenter(), 6, { animate: false }); // au plus près : fixer le zoom minimum ne déclenche alors aucune animation
      map.setView(bounds.getCenter(), limits() + startZoom(), { animate: false });
      const ro = new ResizeObserver(() => limits());
      ro.observe(box.current);
      map.once('unload', () => ro.disconnect());
      sync();
      setCtx({ L, map, bounds, startZoom });
    });
    return () => { dead = true; map?.remove(); setCtx(null); };
  }, [fond, width, height, fromLatLng]);

  // ---------- Domaines, en vert transparent avec leur nom ----------
  useEffect(() => {
    if (!ctx || fond) return undefined;
    const { L, map } = ctx;
    const group = L.layerGroup().addTo(map);
    for (const d of DOMAINES) {
      L.polygon(d.outline.map((r) => r.map(([x, y]) => pos(x, y))), {
        interactive: false, color: '#1f6b2c', weight: 2.5, opacity: 0.95, lineJoin: 'round', fillColor: '#2f9e44', fillOpacity: 0.38,
      }).addTo(group);
      const name = document.createElement('div');
      name.className = 'carte-nom domaine';
      name.textContent = d.name;
      L.marker(pos(d.x, d.y), {
        icon: L.divIcon({ className: 'carte-ancre', html: name, iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: -1500,
      }).addTo(group);
    }
    return () => group.remove();
  }, [ctx, fond, pos]);

  // ---------- Contours des comtés, en blanc ----------
  useEffect(() => {
    if (!ctx) return undefined;
    const { L, map } = ctx;
    const group = L.layerGroup().addTo(map);
    const rings = (o) => o.map((r) => r.map(([x, y]) => pos(x, y)));
    const drawn = counties.filter((c) => c.outline?.length);
    const line = { interactive: false, fill: false, lineJoin: 'round' };
    for (const c of drawn) L.polygon(rings(c.outline), { ...line, color: '#1c120b', weight: 5, opacity: 0.45 }).addTo(group);
    for (const c of drawn) L.polygon(rings(c.outline), { ...line, color: '#fffaf0', weight: 2, opacity: 0.9 }).addTo(group);
    return () => group.remove();
  }, [ctx, counties, pos]);

  // Le comté sous le viseur ressort davantage.
  useEffect(() => {
    if (!ctx || !zone) return undefined;
    const layer = ctx.L.polygon(zone.outline.map((r) => r.map(([x, y]) => pos(x, y))), {
      interactive: false, color: '#ffffff', weight: 4, lineJoin: 'round', fillColor: '#ffffff', fillOpacity: 0.1,
    }).addTo(ctx.map);
    return () => layer.remove();
  }, [ctx, zone, pos]);

  // ---------- Icônes, noms et repères ----------
  useEffect(() => {
    if (!ctx) return undefined;
    const { L, map } = ctx;
    const group = L.layerGroup().addTo(map);
    const add = (p, isPin) => {
      const label = p.kind === 'comte' || p.kind === 'ville';
      if (filter && !label && (isPin ? 'repere' : catOf(p)) !== filter) return;
      const drag = moving && !isPin;
      const m = L.marker(pos(p.x, p.y), {
        icon: L.divIcon({ className: `carte-ancre${drag ? ' deplacable' : ''}`, html: markerElement(p, isPin, !fond && !moving && isPrinted(p)), iconSize: [0, 0] }),
        draggable: drag, keyboard: !label || isStaff, interactive: !label || isStaff,
        title: '', alt: p.name ?? p.label, zIndexOffset: { comte: -2000, ville: -1000 }[p.kind] ?? (isPin ? 1000 : 0),
      }).addTo(group);
      m.on('click', () => setSel({ type: isPin ? 'pin' : 'place', id: p.id }));
      m.on('dragend', () => {
        const to = fromLatLng(m.getLatLng());
        run(API, { action: 'move_place', id: p.id, ...to }, 'Déplacé.').then((good) => { if (!good) m.setLatLng(pos(p.x, p.y)); });
      });
    };
    places.forEach((p) => add(p, false));
    pins.forEach((p) => add(p, true));
    return () => group.remove();
  }, [ctx, places, pins, filter, moving, isStaff, fond, pos, fromLatLng, run]);

  // ---------- Interventions du médecin : un clic sur l'icône verte la termine ----------
  useEffect(() => {
    if (!ctx) return undefined;
    const { L, map } = ctx;
    const group = L.layerGroup().addTo(map);
    for (const a of alerts) {
      const m = L.marker(pos(a.x, a.y), {
        icon: L.divIcon({ className: 'carte-ancre', html: alertElement(a.name), iconSize: [0, 0] }),
        title: 'Clique quand l’intervention est effectuée', alt: `Intervention : ${a.name}`, zIndexOffset: 3000,
      }).addTo(group);
      m.on('click', () => run('/api/medecin', { action: 'done', id: a.id }, 'Intervention effectuée.').then((good) => { if (good) m.remove(); }));
    }
    for (const a of calls) {
      const m = L.marker(pos(a.x, a.y), {
        icon: L.divIcon({ className: 'carte-ancre', html: alertElement(a.reason, 'etoile'), iconSize: [0, 0] }),
        title: 'Clique pour classer l’appel', alt: `Appel : ${a.reason}`, zIndexOffset: 3000,
      }).addTo(group);
      m.on('click', () => run('/api/police', { action: 'call_done', call: a.id }).then((good) => { if (good) m.remove(); }));
    }
    return () => group.remove();
  }, [ctx, alerts, calls, pos, run]);

  // « Voir sur la carte » : /carte?intervention=12 amène la vue sur le blessé, ?appel=12 sur le lieu de l'appel.
  const params = useSearchParams();
  const wanted = Number(params.get('intervention'));
  const wantedCall = Number(params.get('appel'));
  useEffect(() => {
    const a = ctx && (alerts.find((x) => x.id === wanted) ?? calls.find((x) => x.id === wantedCall));
    if (!a) return;
    const zoom = Math.max(ctx.map.getZoom(), 2.5);
    // Un peu au-dessus du centre, pour que le viseur ne cache pas l'icône.
    const target = ctx.map.project(pos(a.x, a.y), zoom).add([0, 95]);
    ctx.map.flyTo(ctx.map.unproject(target, zoom), zoom, { duration: 0.8 });
    window.history.replaceState(null, '', '/carte'); // le même bouton doit pouvoir resservir
  }, [ctx, alerts, calls, wanted, wantedCall, pos]);

  // ---------- Clic sur la carte : centre le viseur, ou ajoute un point au tracé ----------
  const tracing = mode?.type === 'trace';
  useEffect(() => {
    if (!ctx) return undefined;
    const click = (e) => {
      if (tracing) {
        const p = fromLatLng(e.latlng);
        setMode((m) => ({ ...m, pts: [...m.pts, [p.x, p.y]] }));
      } else {
        setSel(null);
        setTools(false);
        ctx.map.panTo(e.latlng);
      }
    };
    ctx.map.on('click', click);
    return () => ctx.map.off('click', click);
  }, [ctx, tracing, fromLatLng]);

  const pts = tracing ? mode.pts : null;
  useEffect(() => {
    if (!ctx || !pts?.length) return undefined;
    const { L, map } = ctx;
    const group = L.layerGroup().addTo(map);
    L.polygon(pts.map(([x, y]) => pos(x, y)), { interactive: false, color: '#cf271e', weight: 3, dashArray: '8 6', fillOpacity: 0.12 }).addTo(group);
    for (const [x, y] of pts) L.circleMarker(pos(x, y), { interactive: false, radius: 5, color: '#fff', weight: 2, fillColor: '#cf271e', fillOpacity: 1 }).addTo(group);
    return () => group.remove();
  }, [ctx, pts, pos]);

  // ---------- Actions ----------
  const aim = useCallback(() => (ctx ? fromLatLng(ctx.map.getCenter()) : center), [ctx, center, fromLatLng]);
  const goTo = (p, zoom = 2.5) => ctx?.map.flyTo(pos(p.x, p.y), Math.max(ctx.map.getZoom(), zoom), { duration: 0.8 });
  const recenter = useCallback(() => {
    if (ctx) ctx.map.flyTo(ctx.bounds.getCenter(), ctx.map.getMinZoom() + ctx.startZoom(), { duration: 0.7 });
  }, [ctx]);
  const setDestination = useCallback(() => run(API, { action: 'set_destination', ...aim() }, 'Destination définie.'), [run, aim]);
  const openSend = useCallback((at) => {
    if (!enJeu) setToast('Clique d’abord sur « Je suis en jeu » pour envoyer un point.');
    else setForm({ type: 'send', at });
  }, [enJeu, setToast]);

  // Raccourcis clavier, sauf pendant qu'on écrit ou qu'une fenêtre est ouverte.
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key === 'Escape') {
        if (form) setForm(null);
        else { setMode(null); setSel(null); setTools(false); }
        return;
      }
      if (form || mode || busy || document.querySelector('.modal-back')) return;
      const el = e.target;
      if (el.closest?.('input, textarea, select')) return;
      const key = e.key.toLowerCase();
      if (key === 'r') recenter();
      else if (key === 'f') { e.preventDefault(); setForm({ type: 'pin', at: aim() }); }
      else if (key === 'g') { e.preventDefault(); openSend(aim()); }
      // Entrée active déjà le bouton ou l'icône choisi au clavier : on ne la détourne pas.
      else if (key === 'enter' && (el === document.body || el === box.current)) setDestination();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [form, mode, busy, recenter, aim, openSend, setDestination]);

  const startCompany = () => { setSel(null); setMode({ type: 'company', id: companies[0].id }); };
  const placeHere = async () => {
    if (mode.type === 'place') { setForm({ type: 'lieu', at: aim() }); return; }
    if (await run(API, { action: 'place_company', companyId: mode.id, ...aim() }, 'Entreprise placée sur la carte.')) setMode(null);
  };
  const finishTrace = async () => {
    if (await run(API, { action: 'outline', id: mode.id, outline: [mode.pts] }, 'Contour enregistré.')) setMode(null);
  };
  const remove = async (body, message) => { if (await run(API, body, message)) setSel(null); };

  // ---------- Recherche ----------
  const results = useMemo(() => {
    const s = norm(q.trim());
    if (!s) return [];
    const milieu = (v) => (Math.min(...v) + Math.max(...v)) / 2; // la vue se centre sur la zone, pas sur son nom
    const domaines = fond ? [] : DOMAINES.map(({ name, outline: [r] }) => ({
      p: { id: name, name, kind: 'domaine', x: milieu(r.map((c) => c[0])), y: milieu(r.map((c) => c[1])) }, type: 'domaine',
    }));
    return [...places.map((p) => ({ p, type: 'place' })), ...domaines, ...pins.map((p) => ({ p, type: 'pin' }))]
      .filter(({ p }) => norm(`${p.name ?? p.label} ${p.typeLabel ?? ''} ${p.city ?? ''} ${MAP_ICONS[iconOf(p)]?.label ?? ''}`).includes(s)).slice(0, 8);
  }, [q, places, pins, fond]);
  const pick = ({ p, type }) => {
    setQ('');
    setFilter(null);
    goTo(p, p.kind === 'comte' ? 1.5 : 2.5);
    setSel(type === 'domaine' ? null : { type, id: p.id });
  };
  const subtitle = (p) => p.typeLabel ?? { comte: 'Comté', ville: 'Ville', domaine: 'Domaine' }[p.kind] ?? MAP_ICONS[iconOf(p)]?.label;

  const canEditCompany = selected?.kind === 'entreprise' && companies.some((c) => c.id === selected.companyId);

  return (
    <main className={`carte-page${tracing ? ' trace' : ''}`} ref={frame}>
      <h1 className="sr-only">Carte</h1>
      {/* Leaflet ajoute ses propres classes ici : ne pas rendre className variable. */}
      <div className="carte" ref={box} role="application" aria-label="Carte des comtés : glisse pour te déplacer, molette pour zoomer" />
      <div className="carte-ombre" aria-hidden="true" />
      {!tracing && (
        <svg className="carte-viseur" viewBox="0 0 64 64" aria-hidden="true">
          <circle className="fond" cx="32" cy="32" r="24" pathLength="80" />
          <circle cx="32" cy="32" r="24" pathLength="80" />
          <path d="M32 2v7M32 55v7M2 32h7M55 32h7" />
          <rect x="30" y="30" width="4" height="4" transform="rotate(45 32 32)" />
        </svg>
      )}

      {/* Recherche et filtres */}
      <div className="carte-gauche">
        <div className="carte-recherche">
          <Icon name="search" size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Entreprise, ville, comté…" aria-label="Chercher sur la carte"
            onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) pick(results[0]); }} />
          {q && (
            <ul className="carte-resultats">
              {results.map((r) => (
                <li key={`${r.type}${r.p.id}`}>
                  <button type="button" onClick={() => pick(r)}><b>{r.p.name ?? r.p.label}</b><small>{subtitle(r.p)}</small></button>
                </li>
              ))}
              {results.length === 0 && <li className="vide">Rien trouvé.</li>}
            </ul>
          )}
        </div>
        <div className="carte-filtres" role="group" aria-label="Filtrer la carte">
          <button type="button" className={filter ? '' : 'actif'} aria-pressed={!filter} aria-label="Tout afficher" data-nom="Tout afficher" onClick={() => setFilter(null)}><Icon name="map" size={20} /></button>
          <hr />
          {CATEGORIES.map((c) => (
            <button key={c.key} type="button" className={filter === c.key ? 'actif' : ''} aria-pressed={filter === c.key} aria-label={c.label} data-nom={c.label}
              onClick={() => setFilter((f) => (f === c.key ? null : c.key))}><MapIcon name={c.icon} /></button>
          ))}
        </div>
      </div>

      <div className="carte-zone" role="status">
        <b>{zone?.name ?? 'Au large'}</b>
        {destination && <button type="button" onClick={() => { goTo(destination); setSel({ type: 'pin', id: destination.id }); }}>Destination : {destination.label}</button>}
      </div>

      {/* Commandes de droite */}
      <div className="carte-droite">
        <div className="carte-zoom">
          <button type="button" aria-label="Dézoomer" onClick={() => ctx?.map.zoomOut()}>−</button>
          <button type="button" aria-label="Zoomer" onClick={() => ctx?.map.zoomIn()}>+</button>
        </div>
        <button type="button" className="carte-cmd" onClick={recenter}><MapIcon name="croix" size={18} /><span>Recentrer</span><kbd>R</kbd></button>
        <button type="button" className="carte-cmd" disabled={busy || Boolean(mode)} onClick={() => setForm({ type: 'pin', at: aim() })}><MapIcon name="repere" size={18} /><span>Ajouter un repère</span><kbd>F</kbd></button>
        <button type="button" className="carte-cmd" disabled={busy || Boolean(mode)} onClick={setDestination}><MapIcon name="destination" size={18} /><span>Définir une destination</span><kbd>Entrée</kbd></button>
        <button type="button" className="carte-cmd" disabled={busy || Boolean(mode)} onClick={() => openSend(aim())}><MapIcon name="recu" size={18} /><span>Envoyer un point</span><kbd>G</kbd></button>
      </div>

      {size.source && <div className="carte-source">Plan : {size.source}</div>}

      {/* Bas de carte : placer, ou suite du placement en cours */}
      <div className="carte-bas">
        {!mode && (
          <>
            {companies.length > 0 && <button type="button" className="btn" onClick={startCompany}><Icon name="work" size={18} /> {isStaff ? 'Placer une entreprise' : 'Placer mon entreprise'}</button>}
            {isStaff && <button type="button" className="btn primary" onClick={() => { setSel(null); setMode({ type: 'place' }); }}>+ Ajouter un lieu</button>}
            {isStaff && <button type="button" className={`btn${moving ? ' primary' : ''}`} aria-expanded={tools} onClick={() => setTools((t) => !t)}>Régler la carte</button>}
          </>
        )}
        {mode && (
          <div className="carte-consigne">
            {mode.type === 'company' && (companies.length > 1 ? (
              <select className="input" aria-label="Entreprise à placer" value={mode.id} onChange={(e) => setMode({ ...mode, id: Number(e.target.value) })}>
                {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            ) : <b>{companies[0].name}</b>)}
            <p>{tracing ? `Clique le long de la frontière de ${counties.find((c) => c.id === mode.id)?.name ?? 'ce comté'} (${mode.pts.length} points).` : 'Amène le viseur sur le bon endroit.'}</p>
            {tracing ? (
              <>
                <button type="button" className="btn" disabled={!mode.pts.length} onClick={() => setMode({ ...mode, pts: mode.pts.slice(0, -1) })}>Annuler le dernier</button>
                <button type="button" className="btn primary" disabled={busy || mode.pts.length < 3} onClick={finishTrace}>Terminer</button>
              </>
            ) : <button type="button" className="btn primary" disabled={busy || !ctx} onClick={placeHere}>Poser ici</button>}
            <button type="button" className="btn" onClick={() => setMode(null)}>Annuler</button>
          </div>
        )}
      </div>

      {tools && !mode && (
        <section className="carte-fiche outils" aria-label="Réglages de la carte">
          <button type="button" className="carte-x" aria-label="Fermer" onClick={() => setTools(false)}><Icon name="close" size={16} /></button>
          <h2>Régler la carte</h2>
          <button type="button" className={`btn${moving ? ' primary' : ''}`} aria-pressed={moving} onClick={() => setMoving((m) => !m)}>{moving ? 'Arrêter de déplacer' : 'Déplacer icônes et noms'}</button>
          <p className="muted">{moving ? 'Fais glisser une icône ou un nom : c’est enregistré tout seul.' : 'Clique sur un nom ou une icône pour le modifier, ou pour retracer un comté.'}</p>
          {isModerator && <button type="button" className="btn" onClick={() => setForm({ type: 'fond' })}>Changer l’image de fond</button>}
          <button type="button" className="btn" disabled={busy}
            onClick={() => { if (window.confirm('Remettre les contours d’origine des comtés ?')) run(API, { action: 'reset_outlines' }, 'Contours remis à l’origine.'); }}>Contours d’origine</button>
        </section>
      )}

      {selected && !mode && !tools && (
        <section className="carte-fiche" aria-label={selected.name ?? selected.label}>
          <button type="button" className="carte-x" aria-label="Fermer" onClick={() => setSel(null)}><Icon name="close" size={16} /></button>
          <div className="kicker">{subtitle(selected)}</div>
          <h2>{selected.name ?? selected.label}</h2>
          {selected.kind !== 'comte' && <p className="muted">{describePoint(places.filter((p) => p !== selected), selected.x, selected.y)}</p>}
          {selected.kind === 'entreprise' && (
            <p><strong className={selected.isOpen ? 'ouvert' : 'ferme'}>{selected.isOpen ? 'Ouvert' : 'Fermé'}</strong> · {selected.leaderTitle} : {selected.leader}</p>
          )}
          {selected.description && <p className="texte">{selected.description}</p>}
          <div className="carte-fiche-actions">
            {sel.type === 'pin' && <button type="button" className="btn danger" disabled={busy} onClick={() => remove({ action: 'delete_pin', id: selected.id }, 'Repère supprimé.')}>Supprimer</button>}
            {sel.type === 'pin' && selected.kind !== 'destination' && <button type="button" className="btn" onClick={() => openSend({ x: selected.x, y: selected.y })}>Envoyer</button>}
            {selected.kind === 'entreprise' && <Link className="btn" href="/metiers">Voir dans Métiers</Link>}
            {canEditCompany && <button type="button" className="btn" onClick={() => { setMode({ type: 'company', id: selected.companyId }); setSel(null); }}>Déplacer</button>}
            {canEditCompany && <button type="button" className="btn danger" disabled={busy} onClick={() => remove({ action: 'remove_company', companyId: selected.companyId }, 'Entreprise retirée de la carte.')}>Retirer</button>}
            {isStaff && sel.type === 'place' && selected.kind !== 'entreprise' && (
              <>
                <button type="button" className="btn" onClick={() => setForm({ type: 'lieu', place: selected })}>Modifier</button>
                {selected.kind === 'comte' && <button type="button" className="btn" onClick={() => { setMode({ type: 'trace', id: selected.id, pts: [] }); setSel(null); }}>Retracer</button>}
                <button type="button" className="btn danger" disabled={busy}
                  onClick={() => { if (window.confirm(`Retirer « ${selected.name} » de la carte ?`)) remove({ action: 'delete_place', id: selected.id }, 'Retiré de la carte.'); }}>Retirer</button>
              </>
            )}
          </div>
        </section>
      )}

      {form?.type === 'pin' && <NomForm busy={busy} onClose={() => setForm(null)} onSubmit={async (label) => { if (await run(API, { action: 'add_pin', label, ...form.at }, 'Repère ajouté.')) setForm(null); }} />}
      {form?.type === 'send' && <PointForm busy={busy} where={describePoint(places, form.at.x, form.at.y)} onClose={() => setForm(null)}
        onSubmit={async (to, label) => { if (await run(API, { action: 'send_pin', to, label, ...form.at }, 'Point envoyé.')) setForm(null); }} />}
      {form?.type === 'lieu' && <LieuForm busy={busy} place={form.place} onClose={() => setForm(null)}
        onSubmit={async (v) => {
          const body = form.place ? { action: 'edit_place', id: form.place.id, ...v } : { action: 'add_place', ...form.at, ...v };
          if (await run(API, body, form.place ? 'Modifié.' : 'Ajouté sur la carte.')) { setForm(null); setMode(null); }
        }} />}
      {form?.type === 'fond' && <CarteFond custom={Boolean(fond)} notify={setToast} onClose={() => setForm(null)} />}
      {toastEl}
    </main>
  );
}
