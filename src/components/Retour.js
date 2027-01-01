'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import Link from 'next/link';

/** « Retour Échap » de l'en-tête : revient d'un cran (section du wiki, puis menu d'accueil). */
export default function Retour() {
  const path = usePathname();
  const router = useRouter();
  const cible = path.startsWith('/wiki/') ? '/wiki' : '/';

  useEffect(() => {
    // La carte garde Échap pour ses propres outils.
    if (path.startsWith('/carte')) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.repeat) return;
      // Jamais pendant une saisie ni avec une fenêtre ouverte : on perdrait ce qui est en cours.
      if (document.querySelector('[aria-modal="true"]') || e.target.closest?.('input, textarea, select')) return;
      if ([...document.querySelectorAll('main textarea, main input:not([type=checkbox]):not([type=radio])')].some((c) => c.value !== c.defaultValue)) return;
      router.push(cible);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [path, cible, router]);

  return <Link className="invite" href={cible}>Retour{!path.startsWith('/carte') && <kbd>Échap</kbd>}</Link>;
}
