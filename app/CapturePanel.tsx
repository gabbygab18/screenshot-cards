import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/glint/button';
import { Checkbox } from '@/components/glint/checkbox';
import { Progress } from '@/components/glint/progress';
import { ImageIcon, StopIcon, WindowIcon } from '@/icons/icon';
import { problem, success } from '@/lib/alert';
import { api } from '@/lib/api';
import type { Status, Widget } from '@/lib/browser';
import { STATES, type State } from '@/lib/store';
import type { Setting } from '@/lib/writer';

type Props = { onCapture: (c: { image: string; settings: Setting[]; tab: string; widget: string }, follow: boolean) => Promise<void>;
  stateOf: (widget: string) => State | undefined; onState: (widget: string, s: State) => void; has: (widget: string, tab: string) => boolean;
};

export default function CapturePanel({ onCapture, stateOf, onState, has }: Props) {
  const [status, setStatus] = useState<Status>({ state: 'closed' });
  const [off, setOff] = useState<string[]>(['Widget preview']); // sections left out
  const [opening, setOpening] = useState(false);
  const [job, setJob] = useState<{ done: number; total: number; tab: string }>();
  const [list, setList] = useState<Widget[]>(); // one widget of each type
  const [chosen, setChosen] = useState<string[]>([]);
  const [listing, setListing] = useState(false);
  const [spot, setSpot] = useState(''); // which widget of the queue is being captured
  const [result, setResult] = useState('');
  const stop = useRef(false), busy = useRef(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>, gone = false;
    const poll = async () => {
      if (!busy.current && !document.hidden) {
        const s = await api<Status>('status').catch(() => null);
        if (s && !gone) setStatus(s);
      }
      if (!gone) timer = setTimeout(poll, 2000);
    };
    poll();
    return () => { gone = true; clearTimeout(timer); };
  }, []);

  const tabs = status.state === 'ready' ? status.tabs : [];
  const picked = tabs.filter(t => !off.includes(t));

  async function openWindow() {
    setOpening(true);
    try { await api('open'); } catch (e) { problem((e as Error).message); }
    setOpening(false);
  }

  /** Captures the tabs one by one and saves where the widget stands. Returns what went wrong. */
  async function captureAll(widget: string, tabs: string[], follow: boolean) {
    const failed: string[] = [];
    let added = 0;
    for (const [done, tab] of tabs.entries()) {
      if (stop.current) break;
      setJob({ done, total: tabs.length, tab });
      try {
        const shot = await api<{ image: string; settings: Setting[] }>('capture', { tab });
        await onCapture({ ...shot, tab, widget }, follow);
        added++;
      } catch (e) { failed.push(`${tab}: ${(e as Error).message}`); }
    }
    if (added < tabs.length) { if (added || stateOf(widget)) onState(widget, 'part'); }
    else if (added || stateOf(widget) === 'part') onState(widget, 'draft');
    return { failed, complete: added === tabs.length };
  }
  function begin() {
    busy.current = true;
    stop.current = false;
    setResult('');
  }
  function end() {
    setJob(undefined);
    setSpot('');
    busy.current = false;
  }

  async function run() {
    if (status.state !== 'ready') return;
    begin();
    const { failed } = await captureAll(status.widget, picked, true);
    if (failed.length) problem(failed.join(' '), 'Some sections were not captured');
    else if (!stop.current) success('Capture finished', `${status.widget} is saved as a draft.`);
    end();
  }

  async function findWidgets() {
    busy.current = true;
    setListing(true);
    setResult('');
    try {
      const all = await api<Widget[]>('widgets');
      const kinds = all.filter((w, i) => all.findIndex(x => x.type === w.type) === i); // same type, same settings
      setList(kinds);
      setChosen(kinds.filter(w => !['draft', 'done'].includes(stateOf(w.type) ?? '')).map(w => w.id));
    } catch (e) { problem((e as Error).message); }
    setListing(false);
    busy.current = false;
  }

  async function runQueue(queue: Widget[]) {
    begin();
    const problems: string[] = [], finished: string[] = [];
    let missed = 0; // widgets in a row that did not open
    for (const [i, w] of queue.entries()) {
      if (stop.current) break;
      setSpot(`Widget ${i + 1} of ${queue.length}: ${w.type}`);
      setJob({ done: 0, total: 1, tab: 'the next widget' });
      try {
        const found = await api<string[]>('widget', { id: w.id });
        missed = 0;
        const { failed, complete } = await captureAll(w.type, found.filter(t => !off.includes(t) && !has(w.type, t)), false);
        if (complete) finished.push(w.id);
        if (failed.length) problems.push(`${w.type}: ${failed.join(' ')}`);
      } catch (e) {
        problems.push(`${w.type}: ${(e as Error).message}`);
        if (++missed === 2) { problems.push('Stopped, because two widgets in a row did not open.'); break; }
      }
    }
    await api('finish').catch(() => {});
    setChosen(ids => ids.filter(id => !finished.includes(id)));
    setResult(`${finished.length} of ${queue.length} ${queue.length === 1 ? 'widget' : 'widgets'} finished and saved.`);
    if (problems.length) problem(problems.join(' '), 'Capture finished with problems');
    else if (!stop.current) success('Capture finished', `Saved as draft: ${queue.map(w => w.type).join(', ')}.`);
    end();
  }

  return (
    <section className="grid content-start gap-4" aria-label="SociableKIT">
      <h2 className="font-semibold">Capture from SociableKIT</h2>
      {status.state !== 'ready' ? (
        <>
          <p className="text-sm text-muted-foreground">
            {status.state === 'closed'
              ? 'Opens a separate Chrome window. Sign in there once and it stays signed in.'
              : 'Chrome is open. Sign in if asked, then open a widget in the customizer. Its sections will show up here.'}
          </p>
          <Button loading={opening} startIcon={<WindowIcon />} onClick={openWindow}>
            {status.state === 'closed' ? 'Open SociableKIT' : 'Show Chrome window'}
          </Button>
        </>
      ) : (
        <>
          <div>
            <p className="font-medium">{status.widget}</p>
            <button className="text-sm text-primary underline-offset-4 hover:underline" disabled={!!job} onClick={() => setOff(off.length ? [] : tabs)}>
              {picked.length === tabs.length ? 'Clear all' : 'Select all'}
            </button>
          </div>
          <div className="grid gap-2.5">
            {tabs.map(t => (
              <Checkbox key={t} label={t} checked={!off.includes(t)} disabled={!!job}
                onChange={e => setOff(e.target.checked ? off.filter(x => x !== t) : [...off, t])} />
            ))}
          </div>
          {!job && (
            <Button disabled={!picked.length || listing} startIcon={<ImageIcon />} onClick={run}>
              Capture {picked.length} {picked.length === 1 ? 'section' : 'sections'}
            </Button>
          )}
          <p className="text-sm text-muted-foreground">It only opens tabs. Your widget settings are never changed or saved. The Chrome window can sit behind this one, but it comes back up if you minimize it.</p>
        </>
      )}
      {job && (
        <div className="grid gap-2">
          {spot && <p className="text-sm font-medium">{spot}</p>}
          <Progress value={job.done} max={job.total} label={`Capturing ${job.tab}`} />
          <Button variant="outline" startIcon={<StopIcon />} onClick={() => { stop.current = true; }}>Stop after this one</Button>
        </div>
      )}
      {status.state !== 'closed' && !job && (
        <div className="grid gap-2.5" role="group" aria-label="Several widgets">
          <h3 className="font-semibold">Several widgets in a row</h3>
          {!list ? <p className="text-sm text-muted-foreground">Captures one widget after another. Each one is saved as a draft when it is finished.</p>
            : !list.length ? <p className="text-sm text-muted-foreground">No widgets were found in this account.</p> : (
              <>
                <button className="justify-self-start text-sm text-primary underline-offset-4 hover:underline" onClick={() => setChosen(chosen.length === list.length ? [] : list.map(w => w.id))}>
                  {chosen.length === list.length ? 'Clear all widgets' : 'Select all widgets'}
                </button>
                {list.map(w => {
                  const s = stateOf(w.type);
                  return <Checkbox key={w.id} label={s ? `${w.type} (${STATES[s]})` : w.type} checked={chosen.includes(w.id)}
                    onChange={e => setChosen(e.target.checked ? [...chosen, w.id] : chosen.filter(x => x !== w.id))} />;
                })}
                <Button disabled={!chosen.length || listing} startIcon={<ImageIcon />} onClick={() => runQueue(list.filter(w => chosen.includes(w.id)))}>
                  Capture {chosen.length} {chosen.length === 1 ? 'widget' : 'widgets'}
                </Button>
                <p className="text-sm text-muted-foreground">
                  One widget per type. Sections already in your library are skipped.{off.length > 0 && ` Left out: ${off.join(', ')}.`}
                </p>
              </>
            )}
          <Button variant="outline" loading={listing} onClick={findWidgets}>{list ? 'Refresh the list' : 'Find my widgets'}</Button>
        </div>
      )}
      <p role="status" className="text-sm font-medium empty:hidden">{result}</p>
    </section>
  );
}
