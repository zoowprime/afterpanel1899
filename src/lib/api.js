import { NextResponse } from 'next/server';
import { currentUser } from './session';
import { GameError } from './game';

export const ok = (data = {}) => NextResponse.json({ ok: true, ...data });
export const fail = (message, status = 400) => NextResponse.json({ ok: false, error: message }, { status });

/** Enveloppe une route : vérifie la connexion (et le staff si demandé), traduit les erreurs. */
export function route(handler, { staff = false } = {}) {
  return async (req, ctx) => {
    try {
      const user = await currentUser();
      if (!user) return fail('Tu n’es pas connecté.', 401);
      if (staff && !user.is_staff) return fail('Réservé au staff.', 403);
      let body = {};
      if (req.method !== 'GET') body = await req.json().catch(() => ({}));
      return await handler({ req, ctx, user, body });
    } catch (err) {
      if (err instanceof GameError) return fail(err.message);
      console.error('[api]', err);
      return fail('Erreur du serveur, réessaie.', 500);
    }
  };
}

export const str = (v, max = 60) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const int = (v) => {
  const n = Number(v);
  return Number.isInteger(n) ? n : NaN;
};
