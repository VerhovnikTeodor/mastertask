// Alternativni obrazec »Nova naloga« (instanca B za A/B test).
//
// Sprememba glede na izvirnik (CreateTaskModal.tsx): skrajšan tok s postopnim razkrivanjem.
// Izvirnik naenkrat pokaže 9 polj, čeprav je obvezen le naslov. Tu je v ospredju samo naslov;
// projekt, odgovorni, rok in prioriteta so kompaktni gumbi z enakimi privzetimi vrednostmi,
// redkeje uporabljena polja (opis, status, začetek, oznake) pa so skrita pod »Več možnosti«.
// Naloga se ustvari s tipko Enter neposredno iz naslova; podrobnosti lahko uporabnik dopolni kasneje.

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useCreateTask, useProject, useProjects } from '../../api/hooks';
import { useFeedback } from '../../context/feedback';
import { useTaskDrawer, useWorkspace } from '../../layout/workspace';
import { Modal, Picker } from '../../components/overlays';
import { Avatar, AvatarStack, Button, Checkbox, cx, EmptyState, Field, Kbd, LabelChip, Select, Textarea } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { ApiError } from '../../lib/api';
import { formatDate, fullName } from '../../lib/format';
import { PRIORITIES, PRIORITY_LABEL, hasRole } from '../../lib/meta';
import type { Priority } from '../../lib/types';
import { useComposerTracking } from './useComposerTracking';
import { trackAB } from '../../lib/variant';

interface Draft {
  projectId: string;
  title: string;
  description: string;
  columnId: string;
  priority: Priority;
  startDate: string;
  dueDate: string;
  assigneeIds: string[];
  labelIds: string[];
}

export function CreateTaskModalB() {
  const { composer, closeComposer } = useWorkspace();
  return (
    <Modal open={Boolean(composer)} onClose={closeComposer} title="Nova naloga" size="md">
      {composer && <QuickComposer initial={composer} onClose={closeComposer} />}
    </Modal>
  );
}

function QuickComposer({ initial, onClose }: { initial: { projectId?: string; columnId?: string; dueDate?: string }; onClose: () => void }) {
  const projects = useProjects({ archived: 'false' });
  const writable = useMemo(() => (projects.data ?? []).filter((p) => hasRole(p.myRole, 'member')), [projects.data]);
  const create = useCreateTask();
  const { toast } = useFeedback();
  const { openTask } = useTaskDrawer();
  const tracking = useComposerTracking();

  const [draft, setDraft] = useState<Draft>({
    projectId: initial.projectId ?? '',
    title: '',
    description: '',
    columnId: initial.columnId ?? '',
    priority: 'medium',
    startDate: '',
    dueDate: initial.dueDate ?? '',
    assigneeIds: [],
    labelIds: [],
  });
  const [more, setMore] = useState(false);
  const [another, setAnother] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  useEffect(() => {
    if (!writable.length) return;
    if (!writable.some((p) => p.id === draft.projectId)) setDraft((d) => ({ ...d, projectId: writable[0].id, columnId: '' }));
  }, [writable, draft.projectId]);

  const project = useProject(draft.projectId || undefined);
  const detail = project.data?.id === draft.projectId ? project.data : undefined;

  useEffect(() => {
    if (!detail) return;
    if (!detail.columns.some((c) => c.id === draft.columnId)) setDraft((d) => ({ ...d, columnId: detail.columns[0]?.id ?? '' }));
  }, [detail, draft.columnId]);

  const changeProject = (projectId: string) =>
    setDraft((d) => ({ ...d, projectId, columnId: '', assigneeIds: [], labelIds: [] }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail || create.isPending) return;
    const next: Record<string, string> = {};
    if (!draft.title.trim()) next.title = 'Vpišite naslov naloge.';
    if (draft.startDate && draft.dueDate && draft.startDate > draft.dueDate) next.dueDate = 'Rok ne more biti pred začetkom.';
    setErrors(next);
    if (Object.keys(next).length) tracking.onValidationError();
    if (next.dueDate) setMore(true);
    if (Object.keys(next).length) return;
    try {
      const { task } = await create.mutateAsync({
        projectId: draft.projectId,
        title: draft.title.trim(),
        description: draft.description.trim(),
        columnId: draft.columnId || undefined,
        priority: draft.priority,
        startDate: draft.startDate || null,
        dueDate: draft.dueDate || null,
        assigneeIds: draft.assigneeIds,
        labelIds: draft.labelIds,
      });
      tracking.onCreated();
      toast({ tone: 'success', title: `Ustvarjena naloga ${task.key}`, description: task.title, action: { label: 'Odpri', onClick: () => openTask(task.id) } });
      if (another) setDraft((d) => ({ ...d, title: '', description: '' }));
      else onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setErrors(err.fields);
        if (err.fields.description || err.fields.columnId || err.fields.startDate || err.fields.labelIds) setMore(true);
      } else setErrors({ form: err instanceof Error ? err.message : 'Naloge ni bilo mogoče ustvariti.' });
    }
  };

  if (projects.isPending) return <div className="modal-pad muted">Nalagam projekte …</div>;
  if (!writable.length) {
    return (
      <EmptyState
        compact
        title="Ni projekta, v katerem bi lahko ustvarili nalogo"
        description="Naloge lahko ustvarjate v aktivnih projektih, kjer ste član z vlogo Član ali višjo. Ustvarite nov projekt ali prosite vodjo projekta za dostop."
        action={<Button onClick={onClose}>Zapri</Button>}
      />
    );
  }

  const current = writable.find((p) => p.id === draft.projectId);
  const members = (detail?.members ?? []).filter((m) => m.isActive && m.role !== 'viewer');
  const assignees = members.filter((m) => draft.assigneeIds.includes(m.id));
  const labels = (detail?.labels ?? []).filter((l) => draft.labelIds.includes(l.id));
  const extraCount = [draft.description.trim(), draft.startDate, draft.labelIds.length > 0].filter(Boolean).length;

  return (
    <form className="stack gap-4" onSubmit={submit} noValidate>
      {errors.form && (
        <p className="form-error" role="alert">
          {errors.form}
        </p>
      )}
      <div className="field">
        <label htmlFor="qt-title" className="sr-only">
          Naslov naloge
        </label>
        <input
          id="qt-title"
          data-autofocus
          className={cx('quick-title', errors.title && 'is-invalid')}
          value={draft.title}
          maxLength={200}
          autoComplete="off"
          aria-invalid={Boolean(errors.title) || undefined}
          aria-describedby={errors.title ? 'qt-title-error' : 'qt-title-hint'}
          placeholder="Kaj je treba narediti?"
          onChange={(e) => set('title', e.target.value)}
        />
        {errors.title ? (
          <p className="field-error" id="qt-title-error" role="alert">
            {errors.title}
          </p>
        ) : (
          <p className="field-hint" id="qt-title-hint">
            Obvezen je samo naslov. Ostalo lahko dopolnite tudi kasneje v podrobnostih naloge.
          </p>
        )}
      </div>

      <div className="quick-chips" role="group" aria-label="Lastnosti naloge">
        <Picker
          multiple={false}
          options={writable.map((p) => ({ value: p.id, label: `${p.key} · ${p.name}`, color: p.color }))}
          value={[draft.projectId]}
          onChange={(v) => v[0] && changeProject(v[0])}
          placeholder="Poišči projekt …"
          width={300}
          trigger={(props) => (
            <button type="button" className="quick-chip" aria-label={`Projekt: ${current?.name ?? ''}`} {...props}>
              <span className="project-dot" style={{ background: current?.color }} />
              <span className="truncate">{current ? current.name : 'Projekt'}</span>
              <Icon name="chevronDown" size={12} />
            </button>
          )}
        />
        <Picker
          options={members.map((m) => ({
            value: m.id,
            label: fullName(m),
            render: (
              <span className="row gap-2 truncate">
                <Avatar user={m} size={20} />
                <span className="truncate">{fullName(m)}</span>
                <span className="muted tabular">{m.openTasks} odprtih</span>
              </span>
            ),
          }))}
          value={draft.assigneeIds}
          onChange={(v) => set('assigneeIds', v)}
          placeholder="Poišči člana …"
          emptyText="V projektu ni aktivnih članov."
          width={300}
          trigger={(props) => (
            <button type="button" className={cx('quick-chip', assignees.length > 0 && 'is-set')} disabled={!detail} {...props}>
              {assignees.length ? <AvatarStack users={assignees} size={18} /> : <Icon name="users" size={14} />}
              <span className="truncate">{assignees.length ? assignees.map((a) => a.firstName).join(', ') : 'Odgovorni'}</span>
            </button>
          )}
        />
        <label className={cx('quick-chip quick-chip-date', draft.dueDate && 'is-set', errors.dueDate && 'is-invalid')}>
          <Icon name="calendar" size={14} />
          <span className="truncate">{draft.dueDate ? `Rok ${formatDate(draft.dueDate)}` : 'Rok'}</span>
          <input
            type="date"
            aria-label="Rok"
            value={draft.dueDate}
            min={draft.startDate || undefined}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker();
              } catch {
                // Brskalnik ne podpira showPicker – izbirnik se odpre ob kliku na polje.
              }
            }}
            onChange={(e) => set('dueDate', e.target.value)}
          />
        </label>
        <Picker
          multiple={false}
          options={PRIORITIES.map((p) => ({ value: p.value, label: p.label }))}
          value={[draft.priority]}
          onChange={(v) => v[0] && set('priority', v[0] as Priority)}
          placeholder="Prioriteta …"
          width={200}
          trigger={(props) => (
            <button type="button" className={cx('quick-chip', draft.priority !== 'medium' && 'is-set')} aria-label={`Prioriteta: ${PRIORITY_LABEL[draft.priority]}`} {...props}>
              <Icon name="bolt" size={14} />
              <span>{PRIORITY_LABEL[draft.priority]}</span>
            </button>
          )}
        />
      </div>
      {errors.dueDate && !more && (
        <p className="field-error" role="alert">
          {errors.dueDate}
        </p>
      )}

      <button type="button" className="quick-more" aria-expanded={more} aria-controls="qt-more" onClick={() => {
          if (!more) trackAB('task_composer_more_options');
          setMore((m) => !m);
        }}>
        <Icon name={more ? 'chevronDown' : 'chevronRight'} size={14} />
        Več možnosti
        {!more && extraCount > 0 && <span className="muted">· izpolnjeno {extraCount}</span>}
        {!more && <span className="muted">(opis, status, začetek, oznake)</span>}
      </button>

      {more && (
        <div id="qt-more" className="stack gap-4">
          <Field label="Opis" htmlFor="task-desc" optional>
            <Textarea
              id="task-desc"
              rows={3}
              maxLength={20000}
              value={draft.description}
              placeholder="Podrobnosti, zahteve, povezave …"
              onChange={(e) => set('description', e.target.value)}
            />
          </Field>
          <div className="form-grid-2">
            <Field label="Status" htmlFor="task-column" error={errors.columnId}>
              <Select id="task-column" value={draft.columnId} disabled={!detail} onChange={(e) => set('columnId', e.target.value)}>
                {detail?.columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Začetek" htmlFor="task-start" optional error={errors.dueDate}>
              <input
                id="task-start"
                className="input"
                type="date"
                value={draft.startDate}
                max={draft.dueDate || undefined}
                onChange={(e) => set('startDate', e.target.value)}
              />
            </Field>
          </div>
          <Field label="Oznake" optional>
            <Picker
              options={(detail?.labels ?? []).map((l) => ({ value: l.id, label: l.name, color: l.color }))}
              value={draft.labelIds}
              onChange={(v) => set('labelIds', v)}
              placeholder="Poišči oznako …"
              emptyText="Projekt nima oznak. Dodate jih v nastavitvah projekta."
              trigger={(props) => (
                <button type="button" className="input input-button" disabled={!detail} {...props}>
                  {labels.length ? (
                    <span className="row gap-1 wrap">
                      {labels.map((l) => (
                        <LabelChip key={l.id} name={l.name} color={l.color} />
                      ))}
                    </span>
                  ) : (
                    <span className="muted">Brez oznak</span>
                  )}
                </button>
              )}
            />
          </Field>
        </div>
      )}

      <div className="modal-actions">
        <Checkbox checked={another} onChange={setAnother} label="Ustvari še eno" />
        <span className="grow" />
        <span className="muted small quick-hint">
          <Kbd>Enter</Kbd> ustvari
        </span>
        <Button variant="ghost" onClick={onClose}>
          Prekliči
        </Button>
        <Button variant="primary" type="submit" loading={create.isPending} disabled={!detail}>
          Ustvari nalogo
        </Button>
      </div>
    </form>
  );
}
