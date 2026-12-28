import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { Button } from '@/components/glint/button';
import { UndoIcon } from '@/icons/icon';
import { suggestCuts, type Cuts, type Shot } from '@/lib/cards';

type Props = { shot: Shot; cuts: Cuts; onChange: (cuts: Cuts) => void };
const LINES = [
  { key: 'a', edge: 0, cls: 'left-1 bg-primary', label: 'Left card ends', text: 'Left ends' },
  { key: 'b', edge: 1, cls: 'right-1 bg-[#b84a00]', label: 'Right card starts', text: 'Right starts' },
] as const;

export default function CutEditor({ shot, cuts, onChange }: Props) {
  const img = useRef<HTMLImageElement>(null);
  const { a, b } = cuts, pc = (v: number) => `${(v / shot.canvas.height) * 100}%`;
  const lost = b > a && !shot.gaps.some(g => g[0] <= a && g[1] >= b);

  const set = (key: keyof Cuts, v: number) => {
    const [min, max] = key === 'a' ? [shot.top + 10, shot.bottom] : [shot.top, shot.bottom - 10];
    onChange({ ...cuts, [key]: Math.round(Math.max(min, Math.min(max, v))) });
  };
  const drag = (e: PointerEvent, key: keyof Cuts, edge: 0 | 1) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = img.current!.getBoundingClientRect(), k = shot.canvas.height / r.height;
    const y = (e.clientY - r.top) * k;
    const near = shot.gaps.map(g => g[edge]).sort((m, n) => Math.abs(m - y) - Math.abs(n - y))[0];
    set(key, near !== undefined && Math.abs(near - y) < 10 * k ? near : y);
  };
  const nudge = (e: KeyboardEvent, key: keyof Cuts, edge: 0 | 1) => {
    const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    const v = cuts[key], stops = shot.gaps.map(g => g[edge]).filter(g => (g - v) * d > 0);
    set(key, e.shiftKey || !stops.length ? v + d : d > 0 ? stops[0] : stops[stops.length - 1]);
  };

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Where to split</h2>
        <Button size="sm" variant="ghost" startIcon={<UndoIcon />} onClick={() => onChange(suggestCuts(shot))}>Reset</Button>
      </div>
      <p className={lost ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
        {lost ? 'Rows between the two lines are missing from both cards.' : 'Drag the lines. They snap to blank space. Yellow rows appear on both cards.'}
      </p>
      <div className="relative border select-none">
        <img ref={img} src={shot.url} alt="Original screenshot" draggable={false} className="block w-full" />
        <div className="pointer-events-none absolute inset-x-0 bg-amber-400/25" style={{ top: pc(b), height: pc(Math.max(0, a - b)) }} />
        {LINES.map(({ key, edge, cls, label, text }) => (
          <div key={key} className="absolute inset-x-0 -mt-3 h-6 cursor-ns-resize touch-none" style={{ top: pc(cuts[key]) }} role="slider" tabIndex={0}
            aria-orientation="vertical" aria-label={label} aria-valuemin={shot.top} aria-valuemax={shot.bottom} aria-valuenow={cuts[key]}
            onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={e => drag(e, key, edge)} onKeyDown={e => nudge(e, key, edge)}>
            <span className={`absolute inset-x-0 top-[11px] h-0.5 ${cls.split(' ')[1]}`} />
            <span className={`absolute top-0.5 rounded-sm px-2 text-xs leading-5 text-white ${cls}`}>{text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
