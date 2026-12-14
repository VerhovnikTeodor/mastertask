// Alternativna stran Nastavitve (instanca B za A/B test).
//
// Sprememba glede na izvirnik (SettingsPage.tsx): en dosleden način shranjevanja.
// V izvirniku se profil shrani z gumbom, videz pa samodejno ob vsakem kliku. Tu so profil in videz
// en obrazec; spremembe se takoj pokažejo kot predogled, shranijo pa se skupaj prek pritrjene
// pasice »Neshranjene spremembe« (Shrani / Zavrzi). Ob odhodu s strani aplikacija opozori na
// neshranjene spremembe. Sprememba gesla ostaja ločena, ker zahteva potrditev s trenutnim geslom.

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUpdateProfile } from '../../api/hooks';
import { applyTheme, useCurrentUser } from '../../context/auth';
import { useFeedback } from '../../context/feedback';
import { useWorkspace } from '../../layout/workspace';
import { PageHeader } from '../../components/common';
import { Avatar, Button, Field, Input, Kbd, Segmented, SectionCard } from '../../components/ui';
import { ApiError } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { PALETTE } from '../../lib/meta';
import { setVariant, trackAB } from '../../lib/variant';
import type { User } from '../../lib/types';
import { PasswordSection, PrefRow } from './SettingsPage';

type Theme = 'light' | 'dark' | 'system';
type Density = 'comfortable' | 'compact';
type TaskView = 'board' | 'list';

interface SettingsForm {
  firstName: string;
  lastName: string;
  jobTitle: string;
  avatarColor: string;
  theme: Theme;
  density: Density;
  defaultTaskView: TaskView;
}

const FIELD_LABELS: Record<keyof SettingsForm, string> = {
  firstName: 'ime',
  lastName: 'priimek',
  jobTitle: 'delovno mesto',
  avatarColor: 'barva avatarja',
  theme: 'tema',
  density: 'gostota prikaza',
  defaultTaskView: 'privzeti pogled',
};

function fromUser(user: User): SettingsForm {
  return {
    firstName: user.firstName,
    lastName: user.lastName,
    jobTitle: user.jobTitle ?? '',
    avatarColor: user.avatarColor,
    theme: user.preferences.theme ?? 'system',
    density: user.preferences.density ?? 'comfortable',
    defaultTaskView: user.preferences.defaultTaskView ?? 'board',
  };
}

function applyLook(theme: Theme, density: Density) {
  applyTheme(theme);
  document.documentElement.dataset.density = density;
}

export default function SettingsPageB() {
  useEffect(() => {
    setVariant('b');
    trackAB('settings_viewed');
  }, []);
  return (
    <div className="page page-narrow">
      <PageHeader title="Nastavitve" description="Profil, videz aplikacije in varnost računa." />
      <div className="stack gap-5">
        <ProfileAndPreferences />
        <PasswordSection />
      </div>
    </div>
  );
}

function ProfileAndPreferences() {
  const user = useCurrentUser();
  const update = useUpdateProfile();
  const { success, confirm } = useFeedback();
  const { openShortcuts } = useWorkspace();
  const navigate = useNavigate();

  const saved = fromUser(user);
  const [form, setForm] = useState<SettingsForm>(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const changed = (Object.keys(saved) as (keyof SettingsForm)[]).filter((k) => form[k] !== saved[k]);
  const dirty = changed.length > 0;

  // Predogled videza: tema in gostota se uporabita takoj, a se ob odhodu brez shranjevanja povrneta.
  useEffect(() => applyLook(form.theme, form.density), [form.theme, form.density]);
  const savedRef = useRef(saved);
  savedRef.current = saved;
  useEffect(() => () => applyLook(savedRef.current.theme, savedRef.current.density), []);

  const discard = useCallback(() => {
    setForm(savedRef.current);
    setErrors({});
    trackAB('settings_discarded');
  }, []);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!dirty || update.isPending) return;
    const next: Record<string, string> = {};
    if (!form.firstName.trim()) next.firstName = 'Vpišite ime.';
    if (!form.lastName.trim()) next.lastName = 'Vpišite priimek.';
    setErrors(next);
    if (Object.keys(next).length) {
      trackAB('settings_validation_error');
      return;
    }
    try {
      await update.mutateAsync({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        jobTitle: form.jobTitle.trim() || null,
        avatarColor: form.avatarColor,
        preferences: { theme: form.theme, density: form.density, defaultTaskView: form.defaultTaskView },
      });
      setForm((f) => ({ ...f, firstName: f.firstName.trim(), lastName: f.lastName.trim(), jobTitle: f.jobTitle.trim() }));
      trackAB('settings_saved');
      success('Nastavitve shranjene');
    } catch (err) {
      setErrors(err instanceof ApiError && err.fields ? err.fields : { form: err instanceof Error ? err.message : 'Shranjevanje ni uspelo.' });
    }
  };
  const submitRef = useRef(submit);
  submitRef.current = submit;

  // ⌘S / Ctrl+S shrani, opozorilo pri zapiranju zavihka in pri kliku na povezavo znotraj aplikacije.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void submitRef.current();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = async (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || a.origin !== window.location.origin) return;
      if (a.getAttribute('href')?.startsWith('#')) return;
      e.preventDefault();
      e.stopPropagation();
      trackAB('settings_leave_warning');
      const leave = await confirm({
        title: 'Neshranjene spremembe',
        description: 'Spremembe nastavitev še niso shranjene. Ali jih želite zavreči in zapustiti stran?',
        confirmLabel: 'Zavrzi in zapusti',
        tone: 'danger',
      });
      if (leave) navigate(a.pathname + a.search + a.hash);
    };
    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty, confirm, navigate]);

  const summary = changed.map((k) => FIELD_LABELS[k]).join(', ');

  return (
    <form className="stack gap-5" onSubmit={submit} noValidate>
      <SectionCard title="Profil">
        <div className="card-pad stack gap-4">
          <div className="profile-preview">
            <Avatar user={{ ...form, firstName: form.firstName || '?', lastName: form.lastName || '' }} size={52} />
            <div className="stack">
              <strong>{user.email}</strong>
              <span className="muted small">
                {user.role === 'admin' ? 'Skrbnik' : 'Član'} · registriran {formatDate(user.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
            </div>
          </div>
          {errors.form && (
            <p className="form-error" role="alert">
              {errors.form}
            </p>
          )}
          <div className="form-grid-2">
            <Field label="Ime" htmlFor="pf-first" error={errors.firstName}>
              <Input id="pf-first" value={form.firstName} maxLength={80} autoComplete="given-name" invalid={Boolean(errors.firstName)} onChange={(e) => set('firstName', e.target.value)} />
            </Field>
            <Field label="Priimek" htmlFor="pf-last" error={errors.lastName}>
              <Input id="pf-last" value={form.lastName} maxLength={80} autoComplete="family-name" invalid={Boolean(errors.lastName)} onChange={(e) => set('lastName', e.target.value)} />
            </Field>
          </div>
          <Field label="Delovno mesto" htmlFor="pf-title" optional error={errors.jobTitle}>
            <Input id="pf-title" value={form.jobTitle} maxLength={120} placeholder="npr. Frontend razvijalka" autoComplete="organization-title" onChange={(e) => set('jobTitle', e.target.value)} />
          </Field>
          <div className="field">
            <span className="field-label" id="pf-color">
              Barva avatarja
            </span>
            <div className="swatches" role="radiogroup" aria-labelledby="pf-color">
              {PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={form.avatarColor.toLowerCase() === c.toLowerCase()}
                  aria-label={c}
                  className="swatch"
                  style={{ background: c }}
                  onClick={() => set('avatarColor', c)}
                />
              ))}
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Videz in delo">
        <div className="card-pad settings-prefs">
          <PrefRow title="Tema" description="Sistemska tema sledi nastavitvi operacijskega sistema.">
            <Segmented
              label="Tema"
              value={form.theme}
              onChange={(theme) => set('theme', theme)}
              options={[
                { value: 'light', label: 'Svetla' },
                { value: 'dark', label: 'Temna' },
                { value: 'system', label: 'Sistemska' },
              ]}
            />
          </PrefRow>
          <PrefRow title="Gostota prikaza" description="Kompaktni prikaz pokaže več nalog na tabli in v seznamih.">
            <Segmented
              label="Gostota prikaza"
              value={form.density}
              onChange={(density) => set('density', density)}
              options={[
                { value: 'comfortable', label: 'Udobna' },
                { value: 'compact', label: 'Kompaktna' },
              ]}
            />
          </PrefRow>
          <PrefRow title="Privzeti pogled projekta" description="Kateri pogled se odpre, ko izberete projekt.">
            <Segmented
              label="Privzeti pogled projekta"
              value={form.defaultTaskView}
              onChange={(view) => set('defaultTaskView', view)}
              options={[
                { value: 'board', label: 'Tabla' },
                { value: 'list', label: 'Seznam' },
              ]}
            />
          </PrefRow>
          <PrefRow title="Bližnjice na tipkovnici" description="Hitro ustvarjanje nalog, iskanje in premikanje med pogledi.">
            <Button size="sm" icon="keyboard" onClick={openShortcuts}>
              Prikaži bližnjice
            </Button>
          </PrefRow>
        </div>
      </SectionCard>

      {dirty && (
        <div className="save-bar" role="region" aria-label="Neshranjene spremembe">
          <span className="save-bar-dot" aria-hidden="true" />
          <div className="stack grow" style={{ minWidth: 0 }}>
            <strong>Imate neshranjene spremembe</strong>
            <span className="muted small truncate" aria-live="polite">
              Spremenjeno: {summary}
            </span>
          </div>
          <span className="save-bar-hint muted small">
            <Kbd>⌘S</Kbd>
          </span>
          <Button variant="ghost" onClick={discard} disabled={update.isPending}>
            Zavrzi
          </Button>
          <Button type="submit" variant="primary" loading={update.isPending}>
            Shrani spremembe
          </Button>
        </div>
      )}
    </form>
  );
}
