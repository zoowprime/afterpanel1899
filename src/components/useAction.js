'use client';
import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** Envoie une action au serveur, affiche l'erreur éventuelle et rafraîchit la page. run renvoie la réponse, ou false. */
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const run = useCallback(async (url, body, successMessage) => {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({ ok: false, error: 'Réponse illisible.' }));
      if (!data.ok) {
        setToast(data.error || 'Action impossible.');
        return false;
      }
      if (data.message || successMessage) setToast(data.message || successMessage);
      router.refresh();
      return data;
    } catch {
      setToast('Connexion perdue, réessaie.');
      return false;
    } finally {
      setBusy(false);
    }
  }, [router]);

  const toastEl = toast ? <div className="toast" role="status">{toast}</div> : null;
  return { run, busy, toastEl, setToast };
}
