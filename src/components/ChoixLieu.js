'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { describePoint, isPrinted } from '@/lib/carte';
import { addBackground, mapGeometry, markerElement } from './carteLeaflet';

/** Petite carte : un clic pose le point. value = { x, y } ou null. */
export default function ChoixLieu({ places, fond, value, onChange, hint = 'Clique sur la carte, à l’endroit du blessé.' }) {
  const box = useRef(null);
  const [ctx, setCtx] = useState(null);
  const { width, height, pos, fromLatLng } = useMemo(() => mapGeometry(fond), [fond]);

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
      const sync = () => {
        const z = map.getZoom();
        const root = map.getContainer();
        root.style.setProperty('--ville', `${Math.max(12, Math.min(24, 13 + z * 3)).toFixed(1)}px`);
        root.style.setProperty('--comte', `${Math.max(13, Math.min(48, 16 + z * 9)).toFixed(1)}px`);
        root.classList.toggle('loin', z < 1.75);
        root.classList.toggle('comtes-lisibles', z >= 1);
        root.classList.toggle('villes-lisibles', z >= 2);
      };
      map.on('zoomend', sync);
      const zoom = map.getBoundsZoom(bounds);
      map.setView(pos(0.6, 0.45), map.getBoundsZoom(bounds, true) + 0.25, { animate: false }); // les villes, sans le vide autour
      map.setMinZoom(zoom);
      for (const p of places) {
        L.marker(pos(p.x, p.y), {
          icon: L.divIcon({ className: 'carte-ancre', html: markerElement(p, false, !fond && isPrinted(p)), iconSize: [0, 0] }),
          interactive: false, keyboard: false, zIndexOffset: { comte: -2000, ville: -1000 }[p.kind] ?? 0,
        }).addTo(map);
      }
      sync();
      setCtx({ L, map });
    });
    return () => { dead = true; map?.remove(); setCtx(null); };
    // La carte n'est créée qu'une fois : les lieux ne bougent pas pendant qu'on choisit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ctx) return undefined;
    const click = (e) => onChange(fromLatLng(e.latlng));
    ctx.map.on('click', click);
    return () => ctx.map.off('click', click);
  }, [ctx, onChange, fromLatLng]);

  useEffect(() => {
    if (!ctx || !value) return undefined;
    const { L, map } = ctx;
    const m = L.marker(pos(value.x, value.y), {
      icon: L.divIcon({ className: 'carte-ancre', html: markerElement({ kind: 'repere', label: 'Ici' }, true), iconSize: [0, 0] }),
      interactive: false, keyboard: false, zIndexOffset: 1000,
    }).addTo(map);
    return () => m.remove();
  }, [ctx, value, pos]);

  return (
    <div className="choix-lieu">
      <div className="choix-lieu-carte">
        <div className="carte" ref={box} role="application" aria-label="Carte : clique pour poser le lieu" />
        <div className="carte-zoom">
          <button type="button" aria-label="Dézoomer" onClick={() => ctx?.map.zoomOut()}>−</button>
          <button type="button" aria-label="Zoomer" onClick={() => ctx?.map.zoomIn()}>+</button>
        </div>
        {/* Au clavier : les flèches déplacent la carte, ce bouton pose le point au centre. */}
        <button type="button" className="btn mini choix-lieu-centre" disabled={!ctx} onClick={() => onChange(fromLatLng(ctx.map.getCenter()))}>Poser au centre</button>
      </div>
      <div className={value ? '' : 'dim'} role="status">{value ? describePoint(places, value.x, value.y) : hint}</div>
    </div>
  );
}
