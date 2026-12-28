import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Button } from '@/components/glint/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/glint/dialog';
import { CropIcon, EraserIcon, ImageRefreshIcon, RowsIcon, UndoIcon } from '@/icons/icon';
import { analyzeCanvas, coverArea, cropTo, makeShot, removeRows, snapRows, toCanvas, type Rect, type Shot } from '@/lib/cards';

type Props = { shot: Shot; name: string; onApply: (shot: Shot) => void; onClose: () => void };

/** Drag over an area, then crop to it, remove its rows, or cover it. Nothing changes until Save. */
export default function ImageEditor({ shot, name, onApply, onClose }: Props) {
  const [steps, setSteps] = useState<HTMLCanvasElement[]>([]); // first = as opened, last = now
  const [sel, setSel] = useState<Rect>();
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const view = useRef<HTMLCanvasElement>(null), start = useRef<{ x: number; y: number }>(null), file = useRef<HTMLInputElement>(null);
  const now = steps[steps.length - 1] as HTMLCanvasElement | undefined;

  useEffect(() => {
    let gone = false;
    toCanvas(shot.blob).then(c => { if (!gone) setSteps([c]); }, () => { if (!gone) setMsg('This screenshot could not be opened.'); });
    return () => { gone = true; };
  }, [shot]);

  useEffect(() => {
    if (!now || !view.current) return;
    view.current.width = now.width;
    view.current.height = now.height;
    view.current.getContext('2d')!.drawImage(now, 0, 0);
  }, [now]);

  const push = (c: HTMLCanvasElement) => {
    setSteps(s => [...s.slice(0, 1), ...s.slice(1).slice(-8), c]); // each step is a full image, so keep only the last few
    setSel(undefined);
    setMsg('');
  };
  const point = (e: PointerEvent) => {
    const r = view.current!.getBoundingClientRect(), k = now!.width / r.width;
    return { x: Math.max(0, Math.min(now!.width, (e.clientX - r.left) * k)), y: Math.max(0, Math.min(now!.height, (e.clientY - r.top) * k)) };
  };
  const drag = (e: PointerEvent) => {
    if (!start.current || !now) return;
    const p = point(e), s = start.current;
    setSel({ x: Math.round(Math.min(p.x, s.x)), y: Math.round(Math.min(p.y, s.y)), w: Math.round(Math.abs(p.x - s.x)), h: Math.round(Math.abs(p.y - s.y)) });
  };
  const drop = () => {
    start.current = null;
    setSel(s => (s && s.w > 4 && s.h > 4 ? s : undefined));
  };

  function remove() {
    if (!now || !sel) return;
    const [y0, y1] = snapRows(sel.y, sel.y + sel.h, analyzeCanvas(now).gaps, now.height);
    if (now.height - (y1 - y0) < 20) { setMsg('That would remove the whole screenshot. Select a smaller area.'); return; }
    push(removeRows(now, y0, y1));
  }
  async function load(blob: Blob) {
    try { push(await toCanvas(blob)); } catch { setMsg('That file could not be opened as an image.'); }
  }
  async function save() {
    if (!now) return;
    setSaving(true);
    try { onApply(await makeShot(now, shot.original ?? shot.blob)); } catch { setMsg('The changes could not be saved. Try again.'); setSaving(false); }
  }
  const close = () => { if (steps.length < 2 || confirm('Close without saving your changes?')) onClose(); };
  const pc = (v: number, of: number) => `${(v / of) * 100}%`;

  return (
    <Dialog open onOpenChange={o => { if (!o) close(); }}>
      <DialogContent dismissible={false} className="max-w-3xl">
        <DialogTitle>Edit {name}</DialogTitle>
        <DialogDescription className="mt-1">Drag over part of the screenshot, then choose what to do with it.</DialogDescription>

        <div className="sticky -top-6 z-10 -mx-6 my-3 grid gap-2 border-b bg-card px-6 py-3">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={!sel} startIcon={<RowsIcon />} onClick={remove}>Remove rows</Button>
            <Button size="sm" variant="outline" disabled={!sel} startIcon={<CropIcon />} onClick={() => push(cropTo(now!, sel!))}>Crop to this</Button>
            <Button size="sm" variant="outline" disabled={!sel} startIcon={<EraserIcon />} onClick={() => push(coverArea(now!, sel!))}>Cover</Button>
            <span className="grow" />
            <Button size="sm" variant="ghost" disabled={steps.length < 2} startIcon={<UndoIcon />} onClick={() => { setSteps(s => s.slice(0, -1)); setSel(undefined); }}>Undo</Button>
          </div>
          <p role="status" className="text-sm text-destructive empty:hidden">{msg}</p>
        </div>

        <div className="mx-auto w-full max-w-lg border">
          <div className="relative cursor-crosshair touch-none select-none"
            onPointerDown={e => { if (!now || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); start.current = point(e); setSel(undefined); }}
            onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}>
            <canvas ref={view} className="block h-auto w-full" role="img" aria-label="Screenshot being edited" />
            {sel && now && (
              <div className="pointer-events-none absolute border-2 border-primary bg-primary/15"
                style={{ left: pc(sel.x, now.width), top: pc(sel.y, now.height), width: pc(sel.w, now.width), height: pc(sel.h, now.height) }} />
            )}
          </div>
        </div>

        <div className="sticky -bottom-6 -mx-6 mt-4 -mb-6 flex flex-wrap gap-2 border-t bg-card px-6 py-4">
          <Button variant="outline" startIcon={<ImageRefreshIcon />} onClick={() => file.current?.click()}>Replace image</Button>
          {shot.original && <Button variant="outline" onClick={() => load(shot.original!)}>Back to original</Button>}
          <span className="grow" />
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button disabled={steps.length < 2} loading={saving} onClick={save}>Save changes</Button>
        </div>
        <input ref={file} type="file" accept="image/*" hidden aria-label="Replace image"
          onChange={e => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ''; }} />
      </DialogContent>
    </Dialog>
  );
}
