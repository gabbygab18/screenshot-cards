import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/glint/button';
import { Checkbox } from '@/components/glint/checkbox';
import { Progress } from '@/components/glint/progress';
import { ImageIcon, StopIcon, WindowIcon } from '@/icons/icon';
import { api } from '@/lib/api';
import type { Status } from '@/lib/browser';
import type { Setting } from '@/lib/writer';

type Props = { onCapture: (c: { image: string; settings: Setting[]; tab: string; widget: string }) => Promise<void>; onError: (m: string) => void };

export default function CapturePanel({ onCapture, onError }: Props) {
  const [status, setStatus] = useState<Status>({ state: 'closed' });
  const [off, setOff] = useState<string[]>(['Widget preview']); // sections left out
  const [opening, setOpening] = useState(false);
  const [job, setJob] = useState<{ done: number; total: number; tab: string }>();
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
    onError('');
    try { await api('open'); } catch (e) { onError((e as Error).message); }
    setOpening(false);
  }

  async function run() {
    if (status.state !== 'ready') return;
    busy.current = true;
    stop.current = false;
    onError('');
    const failed: string[] = [];
    for (const [done, tab] of picked.entries()) {
      if (stop.current) break;
      setJob({ done, total: picked.length, tab });
      try {
        const shot = await api<{ image: string; settings: Setting[] }>('capture', { tab });
        await onCapture({ ...shot, tab, widget: status.widget });
      } catch (e) { failed.push(`${tab}: ${(e as Error).message}`); }
    }
    if (failed.length) onError(failed.join(' '));
    setJob(undefined);
    busy.current = false;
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
          {job ? (
            <>
              <Progress value={job.done} max={job.total} label={`Capturing ${job.tab}`} />
              <Button variant="outline" startIcon={<StopIcon />} onClick={() => { stop.current = true; }}>Stop after this one</Button>
            </>
          ) : (
            <Button disabled={!picked.length} startIcon={<ImageIcon />} onClick={run}>
              Capture {picked.length} {picked.length === 1 ? 'section' : 'sections'}
            </Button>
          )}
          <p className="text-sm text-muted-foreground">It only opens tabs. Your widget settings are never changed or saved. The Chrome window can sit behind this one, but it comes back up if you minimize it.</p>
        </>
      )}
    </section>
  );
}
