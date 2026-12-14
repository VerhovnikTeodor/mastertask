import { useEffect, useRef } from 'react';
import { trackAB } from '../../lib/variant';

/**
 * Dogodki A/B testa za okno »Nova naloga« (enako za A in B): odprtje, ustvarjena naloga
 * in preklic (okno zaprto, ne da bi bila ustvarjena naloga).
 */
export function useComposerTracking() {
  const created = useRef(false);
  useEffect(() => {
    trackAB('task_composer_opened');
    return () => {
      if (!created.current) trackAB('task_composer_cancelled');
    };
  }, []);
  return {
    onCreated: () => {
      created.current = true;
      trackAB('task_composer_created');
    },
    onValidationError: () => trackAB('task_composer_validation_error'),
  };
}
