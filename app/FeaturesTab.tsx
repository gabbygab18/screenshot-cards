import { useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/glint/button';
import { CopyIcon, EditIcon, StopIcon, WindowIcon } from '@/icons/icon';
import { problem, success, toast } from '@/lib/alert';
import { api } from '@/lib/api';
import { folderOf, hasName, toWebp, uniqueNames, type Item, type Style } from '@/lib/cards';
import { STATES, type State } from '@/lib/store';

type Props = {
  items: Item[]; cur?: Item; style: Style; bg?: HTMLImageElement; header: ReactNode; hidden: boolean;
  stateOf: (widget: string) => State | undefined;
  onOpen: (it: Item) => void; onEdit: (it: Item) => void; onAdded: (it: Item) => void; onDone: (widget: string) => void; onBusy: (busy: boolean) => void;
};
const pause = (ms: number) => new Promise(r => setTimeout(r, ms));
const dataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(b); });
const isAdded = (it: Item) => !!it.added && it.added === it.title.trim(); // a new title is a new feature

/** One widget at a time, like the Features page of the SociableKIT admin: copy the text, or fill in the Add feature form. The user clicks Create. */
export default function FeaturesTab({ items, cur, style, bg, header, hidden, stateOf, onOpen, onEdit, onAdded, onDone, onBusy }: Props) {
  const [step, setStep] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [result, setResult] = useState({ widget: '', text: '' });
  const order = useRef(''); // 'skip' or 'stop', set by the buttons
  const last = useRef(''); // the title this app filled in last, so its own leftover text may be replaced

  const widgets = [...new Set(items.map(folderOf))];
  const widget = cur ? folderOf(cur) : '';
  const list = items.filter(it => folderOf(it) === widget);

  async function copy(what: string, text: string) {
    try { await navigator.clipboard.writeText(text.trim()); toast(`${what} copied`); } catch { problem('Copying was blocked. Select the text and copy it by hand.'); }
  }

  /** Fills in the form for each feature and waits for the user to click Create. */
  async function add(todo: Item[]) {
    if (!bg) return;
    setResult({ widget, text: '' });
    const blank = todo.find(it => !hasName(it) || !it.title.trim() || !it.description.trim());
    if (blank) { problem(`${blank.tab || 'One screenshot'} needs a tab name, a title and a description first. Click Edit to add them.`); return; }
    const names = uniqueNames(list), one = todo.length === 1, there = new Set(list.filter(isAdded).map(it => it.id));
    let added = 0, existed = 0, skipped = 0;
    order.current = '';
    onBusy(true);
    try {
      for (const [i, it] of todo.entries()) {
        if (order.current === 'stop') break;
        order.current = '';
        const title = it.title.trim(), at = `${widget}, ${one ? it.tab : `${i + 1} of ${todo.length}: ${it.tab}`}`;
        setStep(`${at}. Filling in the form.`);
        const blob = await toWebp(it, bg, style);
        if (!blob) throw new Error('This browser cannot make WebP images.');
        const did = await api<'filled' | 'exists'>('feature', { widget, title, description: it.description.trim(), image: await dataUrl(blob), name: names[list.indexOf(it)], last: last.current });
        if (did === 'exists') { existed++; there.add(it.id); onAdded(it); continue; }
        last.current = title;
        setStep(`${at}. Check the form in Chrome, then click Create.`);
        setWaiting(true);
        let away = 0, missing = 0;
        while (!order.current) {
          await pause(1000);
          const s = await api<string>('feature-state', { widget, title });
          if (s === 'added') { added++; there.add(it.id); onAdded(it); break; }
          away = s === 'away' ? away + 1 : 0;
          missing = s === 'missing' ? missing + 1 : 0;
          if (away === 4) await api('feature-list', { widget }); // saving may close the list or reload the page
          if (away > 20 || missing > 10) throw new Error(`${it.tab} is not in the features list. If you clicked Create, reload the admin page and try again: titles that are already there are not added twice.`);
        }
        setWaiting(false);
        if (order.current === 'skip') skipped++;
      }
      if (list.every(it => there.has(it.id))) onDone(widget);
      if (order.current !== 'stop') {
        if (one && existed) problem(`${widget} already has a feature with this title, so it was not added again.`, 'Already there');
        else if (one && added) success('Feature added', `${todo[0].tab} is in the features of ${widget}.`);
        else if (!one) success(skipped ? 'Finished, with some skipped' : `${widget} is done`, [`${added} added`, existed && `${existed} already there`, skipped && `${skipped} skipped`].filter(Boolean).join(', ') + '.');
      }
    } catch (e) { problem((e as Error).message, 'Adding stopped'); }
    setResult({ widget, text: [`${added} added to ${widget}`, existed && `${existed} already there`, skipped && `${skipped} skipped`].filter(Boolean).join(', ') + '.' });
    setWaiting(false);
    setStep('');
    onBusy(false);
  }

  return (
    <div hidden={hidden} className="grid min-h-screen lg:h-screen lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="border-b bg-card p-5 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <h1 className="mb-4 text-lg font-bold">Screenshot cards</h1>
        {header}
        <nav className="grid grid-cols-[minmax(0,1fr)] gap-1" aria-label="Widgets">
          <h2 className="mb-1 font-semibold">Widgets</h2>
          {widgets.map(w => {
            const own = items.filter(it => folderOf(it) === w);
            return (
              <button key={w} aria-current={w === widget} onClick={() => onOpen(own[0])}
                className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted aria-[current=true]:bg-secondary aria-[current=true]:font-medium">
                <span className="min-w-0"><span className="block truncate">{w}</span><span className="block text-xs font-normal text-muted-foreground">{STATES[stateOf(w)!]}</span></span>
                <span className="shrink-0 text-muted-foreground">{own.filter(isAdded).length}/{own.length} added</span>
              </button>
            );
          })}
          {!widgets.length && <p className="text-sm text-muted-foreground">Capture a widget in the Screenshots tab first. Its features will be listed here.</p>}
        </nav>
      </aside>

      <main className="flex min-w-0 flex-col gap-4 p-5 lg:overflow-y-auto">
        {cur ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto text-xl font-bold">{widget} features</h2>
              {step ? (
                <>
                  <Button variant="ghost" disabled={!waiting} onClick={() => { order.current = 'skip'; }}>Skip this one</Button>
                  <Button variant="outline" disabled={!waiting} startIcon={<StopIcon />} onClick={() => { order.current = 'stop'; }}>Stop adding</Button>
                </>
              ) : <Button disabled={!bg} startIcon={<WindowIcon />} onClick={() => add(list)}>Add all {list.length}</Button>}
            </div>
            <p role="status" className={`text-sm ${step ? 'font-medium' : 'text-muted-foreground'}`}>
              {step || (result.widget === widget && result.text) || 'Add feature fills in the form in the SociableKIT admin. Check it there and click Create yourself.'}
            </p>
            <ol className="grid gap-3">
              {list.map((it, i) => (
                <li key={it.id} aria-label={it.tab || 'No name'} className="grid items-start gap-4 rounded-lg border bg-card p-4 sm:grid-cols-[180px_minmax(0,1fr)]">
                  <div className="grid aspect-[3750/1963] place-items-center overflow-hidden rounded-md bg-cover p-2" style={{ backgroundImage: 'url(/bg.png)' }}>
                    <img src={it.shots[0].thumbUrl} alt="" className="max-h-20 max-w-full rounded-sm bg-white object-contain" />
                  </div>
                  <div className="grid gap-2">
                    <p className="text-sm text-muted-foreground">{i + 1}. {it.tab || 'No name'}{isAdded(it) && <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-foreground">Added</span>}</p>
                    <h3 className="font-semibold">{it.title || 'No title yet'}</h3>
                    <p className="max-w-[75ch] text-sm">{it.description || 'No description yet'}</p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" disabled={!it.title} startIcon={<CopyIcon />} onClick={() => copy('Title', it.title)}>Copy title</Button>
                      <Button size="sm" variant="outline" disabled={!it.description} startIcon={<CopyIcon />} onClick={() => copy('Description', it.description)}>Copy description</Button>
                      <Button size="sm" variant="ghost" startIcon={<EditIcon />} onClick={() => onEdit(it)}>Edit</Button>
                      <Button size="sm" variant="secondary" className="sm:ml-auto" disabled={!bg || !!step} startIcon={<WindowIcon />} onClick={() => add([it])}>Add feature</Button>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <div className="grid flex-1 place-content-center justify-items-center gap-2 p-6 text-center">
            <p className="text-xl font-bold">No features yet</p>
            <p className="text-muted-foreground">Capture a widget first. Then copy its titles and descriptions, or add them to SociableKIT from here.</p>
          </div>
        )}
      </main>
    </div>
  );
}
