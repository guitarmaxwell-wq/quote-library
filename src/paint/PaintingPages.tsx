import { useEffect, useState } from 'react';
import { ConfirmButton } from '../components/ConfirmButton';
import { NotesThread, addNote, deleteNote, strikeNote } from '../components/NotesThread';
import { navigate } from '../lib/router';
import { dayOf, longDate } from '../journal/days';
import { preparePhoto, toDataUrl, uploadPhoto, usePhoto, type Prepared } from './images';
import { sizeLabel, type Painting } from './paintings';
import { DetailsFields, detailsOf, type Details } from './PaintingForm';
import { StepPicker } from './Practice';
import { stepIndex, type Path } from './trees';

interface AddProps {
  userId: string | null;
  paths: Path[];
  done: Record<string, string>;
  /** A step to link it to straight away (adding from a step's page). */
  forStep?: string;
  onAdd: (p: Painting) => void;
}

/** Pick a photo, fill in the details, save: it goes up on the wall. */
export function AddPainting({ userId, paths, done, forStep, onAdd }: AddProps) {
  const [photo, setPhoto] = useState<Prepared | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [details, setDetails] = useState<Details>({ title: '', finishedOn: dayOf(), medium: 'Acrylic', widthIn: null, heightIn: null });
  const [stepIds, setStepIds] = useState<string[]>(forStep ? [forStep] : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const p = await preparePhoto(file);
      setPhoto(p);
      setPreview(URL.createObjectURL(p.thumb));
    } catch {
      setError("Couldn't read that photo. Try another one.");
    }
  };

  const save = async () => {
    if (!photo) return;
    setBusy(true);
    setError(null);
    const id = crypto.randomUUID();
    try {
      const paths = userId
        ? await uploadPhoto(userId, id, photo)
        : // Without an account, the (small) photo itself is kept in this browser.
          { imagePath: await toDataUrl(photo.thumb), thumbPath: await toDataUrl(photo.thumb) };
      onAdd({
        id,
        ...details,
        ...paths,
        imageW: photo.width,
        imageH: photo.height,
        notes: [],
        stepIds,
        wallPosition: null,
        createdAt: new Date().toISOString(),
      });
      navigate(`/p/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <div className="padd">
      <button className="link back" onClick={() => history.back()}>
        ‹ Back
      </button>
      <h1 className="page-title">A painting</h1>
      <label className={preview ? 'pphoto-pick has-photo' : 'pphoto-pick'}>
        {preview ? <img src={preview} alt="" /> : <span>Photo</span>}
        <input type="file" accept="image/*" onChange={(e) => void pick(e.target.files?.[0])} />
      </label>
      <DetailsFields initial={details} onChange={setDetails} />
      {paths.length > 0 && <StepPicker paths={paths} done={done} chosen={stepIds} onChange={setStepIds} />}
      <button className="button" disabled={!photo || busy} onClick={() => void save()}>
        {busy ? 'Hanging…' : 'Hang it'}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}

interface ViewProps {
  painting: Painting;
  paths: Path[];
  done: Record<string, string>;
  onUpdate: (id: string, patch: Partial<Painting>) => void;
  onDelete: (id: string) => void;
}

/** One painting, large: its details, notes and the steps it practised. */
export function PaintingView({ painting: p, paths, done, onUpdate, onDelete }: ViewProps) {
  const full = usePhoto(p.imagePath);
  const thumb = usePhoto(p.thumbPath);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Details>(detailsOf(p));
  const [linking, setLinking] = useState(false);
  const steps = stepIndex(paths);
  const size = sizeLabel(p);

  return (
    <div className="pview">
      <button className="link back" onClick={() => navigate('/')}>
        ‹ Wall
      </button>
      <div className="pview-photo">{full || thumb ? <img src={full ?? thumb!} alt={p.title} /> : <span className="canvas blank" />}</div>

      {editing ? (
        <div className="pview-edit">
          <DetailsFields initial={detailsOf(p)} onChange={setDraft} />
          <div className="intention-actions">
            <button
              className="button"
              onClick={() => {
                onUpdate(p.id, draft);
                setEditing(false);
              }}
            >
              Save
            </button>
            <button className="button secondary" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <header className="pview-head">
          <h1>{p.title || 'Untitled'}</h1>
          <p className="pview-meta">
            {[p.medium, size, p.finishedOn ? longDate(p.finishedOn) : 'In progress'].filter(Boolean).join(' · ')}
          </p>
          <button className="link pview-edit-link" onClick={() => (setDraft(detailsOf(p)), setEditing(true))}>
            Edit
          </button>
        </header>
      )}

      {(p.stepIds.length > 0 || paths.length > 0) && (
        <section className="pview-steps">
          <h2 className="section-title">Practice</h2>
          {p.stepIds.map((id) => {
            const s = steps.get(id);
            return s ? (
              <a key={id} className="step-chip" href={`#/step/${id}`}>
                <span className="step-chip-path">{s.path.name}</span> {s.step.title}
              </a>
            ) : null;
          })}
          {linking ? (
            <StepPicker
              paths={paths}
              done={done}
              chosen={p.stepIds}
              onChange={(stepIds) => onUpdate(p.id, { stepIds })}
              onClose={() => setLinking(false)}
            />
          ) : (
            paths.length > 0 && (
              <button className="chip add" onClick={() => setLinking(true)}>
                + Step
              </button>
            )
          )}
        </section>
      )}

      <NotesThread
        heading="Notes"
        notes={p.notes}
        onPost={(text) => onUpdate(p.id, { notes: addNote(p.notes, text) })}
        onStrike={(id) => onUpdate(p.id, { notes: strikeNote(p.notes, id) })}
        onDelete={(id) => onUpdate(p.id, { notes: deleteNote(p.notes, id) })}
      />

      <div className="remove-row">
        <ConfirmButton
          label="Take it down"
          message="Remove this painting and its photo for good?"
          confirmLabel="Remove"
          danger
          onConfirm={() => {
            onDelete(p.id);
            navigate('/');
          }}
        />
      </div>
    </div>
  );
}
