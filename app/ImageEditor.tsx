import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Button } from '@/components/glint/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/glint/dialog';
import { CropIcon, EraserIcon, ImageRefreshIcon, RowsIcon, UndoIcon, ZoomInIcon, ZoomOutIcon } from '@/icons/icon';
import { analyzeCanvas, coverArea, cropTo, makeShot, removeRows, snapRows, toCanvas, type Rect, type Shot } from '@/lib/cards';

type Props = { shot: Shot; name: string; onApply: (shot: Shot) => void; onClose: () => void };

const BASE = 560; // width on screen at 100%
const EDGE = 32; // dragging this close to the edge scrolls
const clampZoom = (z: number) => Math.min(4, Math.max(0.1, z));

/** Drag over an area, then crop to it, remove its rows, or cover it. Nothing changes until Save. */
export default function ImageEditor({ shot, name, onApply, onClose }: Props) {
  const [steps, setSteps] = useState<HTMLCanvasElement[]>([]); // first = as opened, last = now
  const [sel, setSel] = useState<Rect>();
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const view = useRef<HTMLCanvasElement>(null), start = useRef<{ x: number; y: number }>(null), file = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null), mouse = useRef({ x: 0, y: 0 }), hold = useRef<{ x: number; y: number; px: number; py: number }>(null);
  const [zoom, setZoom] = useState(1);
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

  // Zoom around a point on screen (the middle by default), so what you are looking at stays put.
  const zoomTo = (to: number | ((z: number) => number), at?: { x: number; y: number }) => {
    const b = box.current!.getBoundingClientRect(), v = view.current!.getBoundingClientRect();
    const x = at?.x ?? b.left + b.width / 2, y = at?.y ?? b.top + b.height / 2;
    hold.current = { x, y, px: (x - v.left) / v.width, py: (y - v.top) / v.height };
    setZoom(z => clampZoom(typeof to === 'function' ? to(z) : to));
  };
  useLayoutEffect(() => {
    const h = hold.current;
    if (!h) return;
    hold.current = null;
    const v = view.current!.getBoundingClientRect();
    box.current!.scrollBy(v.left + h.px * v.width - h.x, v.top + h.py * v.height - h.y);
  }, [zoom]);
  const fit = () => {
    if (!now) return;
    const b = box.current!;
    setZoom(clampZoom(Math.min((b.clientWidth - 32) / BASE, (b.clientHeight - 32) / ((BASE * now.height) / now.width))));
    b.scrollTo(0, 0);
  };
  useEffect(() => {
    // Added by hand because React's own wheel events cannot stop the page from zooming too.
    const b = box.current!;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomTo(z => z * Math.exp(-Math.max(-100, Math.min(100, e.deltaY)) / 400), { x: e.clientX, y: e.clientY });
    };
    b.addEventListener('wheel', wheel, { passive: false });
    return () => b.removeEventListener('wheel', wheel);
  }, []);

  // While selecting near or past the edge, keep scrolling so an area taller than the window can be selected.
  useEffect(() => {
    const id = setInterval(() => {
      if (!start.current) return;
      const r = box.current!.getBoundingClientRect(), { x, y } = mouse.current;
      const by = (v: number, lo: number, hi: number) => (v < lo + EDGE ? Math.max(-24, (v - lo - EDGE) / 2) : v > hi - EDGE ? Math.min(24, (v - hi + EDGE) / 2) : 0);
      box.current!.scrollBy(by(x, r.left, r.right), by(y, r.top, r.bottom));
    }, 16);
    return () => clearInterval(id);
  }, []);

  const push = (c: HTMLCanvasElement) => {
    setSteps(s => [...s.slice(0, 1), ...s.slice(1).slice(-8), c]); // each step is a full image, so keep only the last few
    setSel(undefined);
    setMsg('');
  };
  const point = (e: { clientX: number; clientY: number }) => {
    const r = view.current!.getBoundingClientRect(), k = now!.width / r.width;
    return { x: Math.max(0, Math.min(now!.width, (e.clientX - r.left) * k)), y: Math.max(0, Math.min(now!.height, (e.clientY - r.top) * k)) };
  };
  const move = (e: PointerEvent) => {
    mouse.current = { x: e.clientX, y: e.clientY };
    select();
  };
  const select = () => {
    if (!start.current || !now) return;
    const p = point({ clientX: mouse.current.x, clientY: mouse.current.y }), s = start.current;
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
      <DialogContent dismissible={false} className="max-w-5xl overflow-hidden p-0">
        <div className="flex h-[calc(100vh-3rem)] flex-col">
          <div className="grid gap-3 border-b px-6 pt-5 pb-3">
            <div className="pr-10">
              <DialogTitle>Edit {name}</DialogTitle>
              <DialogDescription className="mt-1">Drag over part of the screenshot, then choose what to do with it. Hold Ctrl and scroll to zoom.</DialogDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" disabled={!sel} startIcon={<RowsIcon />} onClick={remove}>Remove rows</Button>
              <Button size="sm" variant="outline" disabled={!sel} startIcon={<CropIcon />} onClick={() => push(cropTo(now!, sel!))}>Crop to this</Button>
              <Button size="sm" variant="outline" disabled={!sel} startIcon={<EraserIcon />} onClick={() => push(coverArea(now!, sel!))}>Cover</Button>
              <Button size="sm" variant="ghost" disabled={steps.length < 2} startIcon={<UndoIcon />} onClick={() => { setSteps(s => s.slice(0, -1)); setSel(undefined); }}>Undo</Button>
              <span className="grow" />
              <Button size="sm" variant="ghost" aria-label="Zoom out" disabled={zoom <= 0.1} onClick={() => zoomTo(z => z / 1.25)}><ZoomOutIcon /></Button>
              <button className="w-12 rounded-md text-center text-sm tabular-nums hover:bg-muted" aria-label="Zoom to 100%" onClick={() => zoomTo(1)}>{Math.round(zoom * 100)}%</button>
              <Button size="sm" variant="ghost" aria-label="Zoom in" disabled={zoom >= 4} onClick={() => zoomTo(z => z * 1.25)}><ZoomInIcon /></Button>
              <Button size="sm" variant="outline" disabled={!now} onClick={fit}>Show all</Button>
            </div>
            <p role="status" className="text-sm text-destructive empty:hidden">{msg}</p>
          </div>

          <div ref={box} tabIndex={0} role="region" aria-label="Screenshot area" onScroll={select} className="min-h-0 flex-1 overflow-auto overscroll-contain bg-muted p-4">
            <div className="relative mx-auto cursor-crosshair touch-none shadow-sm select-none" style={{ width: BASE * zoom }}
              onPointerDown={e => {
                if (!now || e.button) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                mouse.current = { x: e.clientX, y: e.clientY };
                start.current = point(e);
                setSel(undefined);
              }}
              onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}>
              <canvas ref={view} className="block h-auto w-full" role="img" aria-label="Screenshot being edited" />
              {sel && now && (
                <div className="pointer-events-none absolute border-2 border-primary bg-primary/15"
                  style={{ left: pc(sel.x, now.width), top: pc(sel.y, now.height), width: pc(sel.w, now.width), height: pc(sel.h, now.height) }} />
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-t px-6 py-4">
            <Button variant="outline" startIcon={<ImageRefreshIcon />} onClick={() => file.current?.click()}>Replace image</Button>
            {shot.original && <Button variant="outline" onClick={() => load(shot.original!)}>Back to original</Button>}
            <span className="grow" />
            <Button variant="ghost" onClick={close}>Cancel</Button>
            <Button disabled={steps.length < 2} loading={saving} onClick={save}>Save changes</Button>
          </div>
        </div>
        <input ref={file} type="file" accept="image/*" hidden aria-label="Replace image"
          onChange={e => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ''; }} />
      </DialogContent>
    </Dialog>
  );
}
