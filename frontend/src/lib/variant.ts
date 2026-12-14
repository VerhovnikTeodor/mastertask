import { useSyncExternalStore } from 'react';
import { prioritizeSession, tagVariant, trackVariantEvent, type AbEvent } from './analytics';

// A/B testiranje: instanca A = izvirne strani, instanca B = alternativne strani.
// Udeleženca usmerimo z vstopno povezavo (/a/… ali /b/…, ali ?ab=a|b);
// dodeljena varianta se zapomni v brskalniku, dokler je ne zamenja druga vstopna povezava.

export type Variant = 'a' | 'b';

const KEY = 'mt-variant';
const listeners = new Set<() => void>();

function read(): Variant {
  try {
    return localStorage.getItem(KEY) === 'b' ? 'b' : 'a';
  } catch {
    return 'a';
  }
}

let current: Variant = read();

export function getVariant(): Variant {
  return current;
}

export function setVariant(variant: Variant) {
  if (variant !== current) {
    current = variant;
    try {
      localStorage.setItem(KEY, variant);
    } catch {
      // Zasebni način brskalnika – varianta velja do osvežitve strani.
    }
    listeners.forEach((l) => l());
  }
  tagVariant(variant);
  prioritizeSession(`ab_test_${variant}`);
}

/** Pošlje dogodek A/B testa s pripono trenutne variante (npr. settings_saved_b). */
export function trackAB(event: AbEvent) {
  trackVariantEvent(event, current);
}

/** Ob zagonu prebere varianto iz vstopnega URL-ja (/a, /b/…, ?ab=b) in jo označi v analitiki. */
export function initVariant() {
  const { pathname, search } = window.location;
  const param = new URLSearchParams(search).get('ab');
  if (param === 'a' || param === 'b') setVariant(param);
  else if (/^\/b(\/|$)/.test(pathname)) setVariant('b');
  else if (/^\/a(\/|$)/.test(pathname)) setVariant('a');
  else setVariant(current);
}

export function useVariant(): Variant {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
  );
}
