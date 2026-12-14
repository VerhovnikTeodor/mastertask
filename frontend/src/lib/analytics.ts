import Clarity from '@microsoft/clarity';

// Analitika (Microsoft Clarity) teče samo v produkcijskem buildu.
const enabled = import.meta.env.PROD;
const PROJECT_ID = 'zag4we6wah';

export type AnalyticsEvent =
  | 'login'
  | 'register'
  | 'logout'
  | 'project_created'
  | 'project_updated'
  | 'project_archived'
  | 'project_restored'
  | 'project_deleted'
  | 'task_created'
  | 'task_updated'
  | 'task_moved'
  | 'task_archived'
  | 'task_restored'
  | 'task_deleted'
  | 'comment_added'
  | 'member_added'
  | 'saved_view_created';

/**
 * Dogodki A/B testa. V Clarity se pošljejo s pripono variante (npr. settings_saved_a, settings_saved_b),
 * da lahko v nadzorni plošči (Smart events, lijaki) vsako instanco štejemo posebej.
 */
export type AbEvent =
  // Stran Nastavitve
  | 'settings_viewed'
  | 'settings_saved' // A: »Shrani profil«; B: »Shrani spremembe« (profil + videz)
  | 'preference_changed' // samo A: samodejno shranjena tema/gostota/pogled
  | 'settings_discarded' // samo B: »Zavrzi«
  | 'settings_leave_warning' // samo B: opozorilo ob odhodu z neshranjenimi spremembami
  | 'settings_validation_error'
  // Okno Nova naloga
  | 'task_composer_opened'
  | 'task_composer_more_options' // samo B: razširitev »Več možnosti«
  | 'task_composer_validation_error'
  | 'task_composer_created'
  | 'task_composer_cancelled';

/** V razvoju (npm run dev) se Clarity ne naloži; dogodke izpišemo v konzolo, da jih lahko preverimo. */
function debug(...args: unknown[]) {
  if (import.meta.env.DEV) console.debug('[clarity]', ...args);
}

/** Napaka analitike (npr. blokirana skripta) ne sme nikoli zrušiti aplikacije. */
function safely(fn: () => void) {
  if (!enabled) return;
  try {
    fn();
  } catch {
    // ignoriramo
  }
}

export function initAnalytics() {
  safely(() => Clarity.init(PROJECT_ID));
}

export function track(event: AnalyticsEvent) {
  debug('event', event);
  safely(() => Clarity.event(event));
}

/** Dogodek A/B testa s pripono variante: settings_saved → settings_saved_b. */
export function trackVariantEvent(event: AbEvent, variant: 'a' | 'b') {
  const name = `${event}_${variant}`;
  debug('event', name);
  safely(() => Clarity.event(name));
}

/** Označi sejo z A/B varianto, da lahko posnetke in dogodke v Clarity filtriramo po instanci. */
export function tagVariant(variant: 'a' | 'b') {
  debug('tag variant =', variant);
  safely(() => Clarity.setTag('variant', variant));
}

/** Sejo A/B testa označi za prednostno, da je Clarity ne izpusti pri vzorčenju posnetkov. */
export function prioritizeSession(reason: string) {
  debug('upgrade', reason);
  safely(() => Clarity.upgrade(reason));
}

/** Poveže sejo s prijavljenim uporabnikom (samo interni ID, brez e-pošte ali imena). */
export function identifyUser(user: { id: string; role: string } | null) {
  if (!user) return;
  safely(() => {
    Clarity.identify(user.id);
    Clarity.setTag('role', user.role);
  });
}
