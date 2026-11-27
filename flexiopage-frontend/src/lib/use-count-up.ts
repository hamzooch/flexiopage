'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

/**
 * Animates from a visual 0 → `target` over `durationMs` once `start` flips
 * true. Uses requestAnimationFrame + ease-out cubic.
 *
 * Important : la valeur initiale rendue est `target`, pas 0. Pourquoi ?
 * Parce qu'avec `useState(0)` le HTML serveur contenait littéralement
 * « 0 pays » / « < 0 min » — les crawlers (Google, aperçus de liens
 * WhatsApp / Facebook) voient donc 0 alors que le chiffre réel est, par
 * ex., 16. Ici, le SSR et le premier paint affichent déjà la bonne valeur ;
 * le hook ne « remet à 0 et compte » que côté client, après hydratation,
 * et seulement si `start === true`. Si l'utilisateur a demandé reduced-
 * motion ou si `start` reste false, la valeur finale est affichée sans
 * animation.
 */
export function useCountUp(target: number, start: boolean, durationMs = 1500): number {
  // initial = target → SSR et first paint rendent la valeur réelle.
  const [value, setValue] = useState(target);
  const rafRef = useRef<number | null>(null);
  const startedRef = useRef(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!start || startedRef.current || target === 0) return;
    // Reduced-motion : on garde la valeur cible, pas d'animation.
    if (reduceMotion) return;
    startedRef.current = true;
    // On repart visuellement de 0 pour l'animation de comptage, mais
    // uniquement une fois côté client (après l'hydratation).
    setValue(0);
    const t0 = performance.now();

    const tick = (now: number) => {
      const elapsed = now - t0;
      const ratio = Math.min(elapsed / durationMs, 1);
      // ease-out cubic — fast start, gentle finish
      const eased = 1 - Math.pow(1 - ratio, 3);
      setValue(Math.round(target * eased));
      if (ratio < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [start, target, durationMs, reduceMotion]);

  return value;
}
