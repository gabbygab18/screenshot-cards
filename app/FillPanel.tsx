import { useRef, useState } from 'react';
import { Button } from '@/components/glint/button';
import { StopIcon, WindowIcon } from '@/icons/icon';
import { problem, success } from '@/lib/alert';
import { api } from '@/lib/api';
import { hasName, toWebp, uniqueNames, type Item, type Style } from '@/lib/cards';

type Props = { folder: Item[]; widget: string; bg?: HTMLImageElement; style: Style; onDone: (widget: string) => void };
const pause = (ms: number) => new Promise(r => setTimeout(r, ms));
const dataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(b); });

/** Puts one section after another into the Add feature form. The user checks each one and clicks Create. */
export default function FillPanel({ folder, widget, bg, style, onDone }: Props) {
  const [step, setStep] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [result, setResult] = useState('');
  const order = useRef(''); // 'skip' or 'stop', set by the buttons

  async function run() {
    if (!bg) return;
    setResult('');
    const blank = folder.find(it => !hasName(it) || !it.title.trim() || !it.description.trim());
    if (blank) { problem(`${blank.tab || 'One screenshot'} needs a tab name, a title and a description first.`); return; }
    const names = uniqueNames(folder);
    let added = 0, existed = 0, skipped = 0, last = '';
    order.current = '';
    try {
      for (const [i, it] of folder.entries()) {
        if (order.current === 'stop') break;
        order.current = '';
        const title = it.title.trim();
        setStep(`${i + 1} of ${folder.length}: ${it.tab}. Filling in the form.`);
        const blob = await toWebp(it, bg, style);
        if (!blob) throw new Error('This browser cannot make WebP images.');
        const did = await api<'filled' | 'exists'>('feature', { widget, title, description: it.description.trim(), image: await dataUrl(blob), name: names[i], last });
        if (did === 'exists') { existed++; continue; }
        last = title;
        setStep(`${i + 1} of ${folder.length}: ${it.tab}. Check the form in Chrome, then click Create.`);
        setWaiting(true);
        let away = 0, missing = 0;
        while (!order.current) {
          await pause(1000);
          const s = await api<string>('feature-state', { widget, title });
          if (s === 'added') { added++; break; }
          away = s === 'away' ? away + 1 : 0;
          missing = s === 'missing' ? missing + 1 : 0;
          if (away === 4) await api('feature-list', { widget }); // saving may close the list or reload the page
          if (away > 20 || missing > 10) throw new Error(`${it.tab} is not in the features list. If you clicked Create, reload the admin page. Then click Fill in SociableKIT again: titles that are already there are skipped.`);
        }
        setWaiting(false);
        if (order.current === 'skip') skipped++;
      }
      if (order.current !== 'stop') {
        if (!skipped) onDone(widget);
        success(skipped ? 'Finished, with some skipped' : `${widget} is done`, [`${added} added`, existed && `${existed} already there`, skipped && `${skipped} skipped`].filter(Boolean).join(', ') + '.');
      }
    } catch (e) { problem((e as Error).message, 'Filling in stopped'); }
    setResult([`${added} added to ${widget}`, existed && `${existed} already there`, skipped && `${skipped} skipped`].filter(Boolean).join(', ') + '.');
    setWaiting(false);
    setStep('');
  }

  if (!step && !folder.length) return null;
  return (
    <section aria-label="Fill in SociableKIT" className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3 text-sm">
      <p role="status" className="mr-auto min-w-0">{step || result || 'Put the titles, descriptions and images into the Features page of the admin. You check each one and click Create.'}</p>
      {step ? (
        <>
          <Button size="sm" variant="ghost" disabled={!waiting} onClick={() => { order.current = 'skip'; }}>Skip this one</Button>
          <Button size="sm" variant="outline" disabled={!waiting} startIcon={<StopIcon />} onClick={() => { order.current = 'stop'; }}>Stop filling in</Button>
        </>
      ) : <Button size="sm" variant="outline" disabled={!bg} startIcon={<WindowIcon />} onClick={run}>Fill in SociableKIT</Button>}
    </section>
  );
}
