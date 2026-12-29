// Matching between the library and the Features page of the SociableKIT admin.
const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
export const sameWidget = (a: string, b: string) => !!norm(a) && norm(a) === norm(b);
/** A line of the features list shows the title, sometimes with its slug right after it ("Your posts." "your-posts-2"). */
export function hasTitle(lines: string[], title: string) {
  const t = norm(title);
  return !!t && lines.some(l => {
    const n = norm(l);
    return n === t || (n.startsWith(t + t) && /^\d*$/.test(n.slice(t.length * 2)));
  });
}
/** "Add Feature — Instagram Profile" gives { kind: 'add', widget: 'Instagram Profile' }. Editing an existing feature is 'other'. */
export function readHeading(text: string): { kind: 'add' | 'list' | 'other'; widget: string } {
  const m = text.replace(/\s+/g, ' ').trim().match(/^(add feature|features)\s*[\u2014\u2013:-]\s*(.+)$/i);
  return m ? { kind: m[1].toLowerCase() === 'features' ? 'list' : 'add', widget: m[2].trim() } : { kind: 'other', widget: '' };
}
