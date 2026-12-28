import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { Button } from '@/components/glint/button';
import { UndoIcon } from '@/icons/icon';
import { suggestCuts, type Cut, type Shot } from '@/lib/cards';

type Props = { shot: Shot; cuts: Cut[]; onChange: (cuts: Cut[]) => void };
const LINES = [
  { key: 'a', edge: 0, cls: 'left-1 bg-primary' },
  { key: 'b', edge: 1, cls: 'right-1 bg-[#b84a00]' },
] as const;

export default function CutEditor({ shot, cuts, onChange }: Props) {
  const img = useRef<HTMLImageElement>(null);
  const pc = (v: number) => `${(v / shot.height) * 100}%`;
  const lost = cuts.some(({ a, b }) => b > a && !shot.gaps.some(g => g[0] <= a && g[1] >= b));

  const set = (i: number, key: keyof Cut, v: number) => {
    // A card always keeps a little height: it ends after it starts.
    const [min, max] = key === 'a' ? [(cuts[i - 1]?.b ?? shot.top) + 10, shot.bottom] : [shot.top, (cuts[i + 1]?.a ?? shot.bottom) - 10];
    onChange(cuts.map((c, n) => (n === i ? { ...c, [key]: Math.round(Math.max(min, Math.min(max, v))) } : c)));
  };
  const drag = (e: PointerEvent, i: number, key: keyof Cut, edge: 0 | 1) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = img.current!.getBoundingClientRect(), k = shot.height / r.height;
    const y = (e.clientY - r.top) * k;
    const near = shot.gaps.map(g => g[edge]).sort((m, n) => Math.abs(m - y) - Math.abs(n - y))[0];
    set(i, key, near !== undefined && Math.abs(near - y) < 10 * k ? near : y);
  };
  const nudge = (e: KeyboardEvent, i: number, key: keyof Cut, edge: 0 | 1) => {
    const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    const v = cuts[i][key], stops = shot.gaps.map(g => g[edge]).filter(g => (g - v) * d > 0);
    set(i, key, e.shiftKey || !stops.length ? v + d : d > 0 ? stops[0] : stops[stops.length - 1]);
  };

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Where to split</h2>
        <Button size="sm" variant="ghost" startIcon={<UndoIcon />} onClick={() => onChange(suggestCuts(shot, cuts.length + 1))}>Reset</Button>
      </div>
      <p className={lost ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
        {lost ? 'Some rows between two lines are missing from every card.' : 'Drag the lines. They snap to blank space. Yellow rows appear on two cards.'}
      </p>
      <div className="relative border select-none">
        <img ref={img} src={shot.url} alt="Original screenshot" draggable={false} className="block w-full" />
        {cuts.map(({ a, b }, i) => <div key={i} className="pointer-events-none absolute inset-x-0 bg-amber-400/25" style={{ top: pc(b), height: pc(Math.max(0, a - b)) }} />)}
        {cuts.flatMap((cut, i) => LINES.map(({ key, edge, cls }) => ({ i, key, edge, cls, value: cut[key], label: `Card ${i + 1 + edge} ${edge ? 'starts' : 'ends'}` }))).map(({ i, key, edge, cls, value, label }) => (
          <div key={key + i} className="absolute inset-x-0 -mt-3 h-6 cursor-ns-resize touch-none" style={{ top: pc(value) }} role="slider" tabIndex={0}
            aria-orientation="vertical" aria-label={label} aria-valuemin={shot.top} aria-valuemax={shot.bottom} aria-valuenow={value}
            onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={e => drag(e, i, key, edge)} onKeyDown={e => nudge(e, i, key, edge)}>
            <span className={`absolute inset-x-0 top-[11px] h-0.5 ${cls.split(' ')[1]}`} />
            <span className={`absolute top-0.5 rounded-sm px-2 text-xs leading-5 text-white ${cls}`}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
