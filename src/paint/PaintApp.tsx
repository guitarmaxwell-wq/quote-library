import { SignIn } from '../components/SignIn';
import { useHashRoute } from '../lib/router';
import { supabase, useSession } from '../lib/supabase';
import { THEME_LABELS, useTheme } from '../lib/theme';
import { AddPainting, PaintingView } from './PaintingPages';
import { wallChanges } from './paintings';
import { PathView, PathsView, StepView } from './Practice';
import { PATHS } from './treeData';
import { usePaint } from './store';
import { Wall } from './Wall';

/** Signed in (or no account configured): the gallery. Signed out: the sign-in page. */
export default function PaintApp() {
  const { session, linkError } = useSession();
  if (supabase && session === undefined) return <p className="empty">Opening the gallery…</p>;
  if (supabase && !session) return <SignIn linkError={linkError} title="The Gallery" motto={null} />;
  const userId = session?.user.id ?? null;
  return <Gallery key={userId ?? 'local'} userId={userId} />;
}

function Gallery({ userId }: { userId: string | null }) {
  const { paintings, done, state, loaded, savePaintings, updatePainting, deletePainting, setStepDone, retry } = usePaint(userId);
  const route = useHashRoute();
  const { theme, cycle } = useTheme();

  let page;
  let tab: 'wall' | 'practice' = 'wall';
  if (route.startsWith('/add')) {
    const forStep = route.slice(5) || undefined;
    page = <AddPainting userId={userId} paths={PATHS} done={done} forStep={forStep} onAdd={(p) => savePaintings([p])} />;
  } else if (route.startsWith('/p/')) {
    const p = paintings.find((x) => x.id === route.slice(3));
    page = p ? (
      <PaintingView painting={p} paths={PATHS} done={done} onUpdate={updatePainting} onDelete={deletePainting} />
    ) : (
      <p className="empty">This painting isn't on the wall.</p>
    );
  } else if (route.startsWith('/path/')) {
    tab = 'practice';
    const path = PATHS.find((x) => x.id === route.slice(6));
    page = path ? <PathView path={path} done={done} /> : <p className="empty">No such path.</p>;
  } else if (route.startsWith('/step/')) {
    tab = 'practice';
    page = <StepView stepId={route.slice(6)} paths={PATHS} done={done} paintings={paintings} onDone={setStepDone} />;
  } else {
    tab = route.startsWith('/practice') ? 'practice' : 'wall';
    const finished = paintings.filter((p) => p.finishedOn).length;
    page = (
      <>
        <div className="masthead">
          <a className="home-link" href="/home/">Home</a>
          <button className="edition-toggle" onClick={cycle}>
            {THEME_LABELS[theme]}
          </button>
          <h1 className="masthead-title">The Gallery</h1>
          <div className="dateline">
            <span>Vol. I</span>
            <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>
            <span>
              {finished} {finished === 1 ? 'Painting' : 'Paintings'}
            </span>
          </div>
        </div>
        {tab === 'practice' ? (
          <PathsView paths={PATHS} done={done} />
        ) : (
          <>
            <div className="wall-actions">
              <a className="button" href="#/add">
                Hang a painting
              </a>
            </div>
            {paintings.length ? (
              <Wall
                paintings={paintings}
                onReorder={(ids) => {
                  const changes = wallChanges(paintings, ids);
                  const byId = new Map(paintings.map((p) => [p.id, p]));
                  savePaintings(changes.map((c) => ({ ...byId.get(c.id)!, wallPosition: c.wallPosition })));
                }}
              />
            ) : (
              <p className="empty">The wall is bare.</p>
            )}
          </>
        )}
      </>
    );
  }

  return (
    <>
      <main className={`page paint${tab === 'wall' && !route.startsWith('/p/') && !route.startsWith('/add') ? ' wide' : ''}`}>
        {loaded ? page : <p className="empty">Fetching your paintings…</p>}
      </main>
      {(state === 'saving' || state === 'offline') && (
        <div className={state === 'saving' ? 'tag-status quiet' : 'tag-status error'} role="status">
          {state === 'saving' ? (
            <span>Saving…</span>
          ) : (
            <>
              <span>Can't reach your account. Changes are kept on this device until they can be saved.</span>
              <span className="tag-status-actions">
                <button className="link" onClick={() => void retry()}>
                  Retry
                </button>
              </span>
            </>
          )}
        </div>
      )}
      <nav className="tabbar" aria-label="Main">
        <a href="#/" className={tab === 'wall' ? 'active' : ''}>Wall</a>
        <a href="#/practice" className={tab === 'practice' ? 'active' : ''}>Practice</a>
      </nav>
    </>
  );
}
