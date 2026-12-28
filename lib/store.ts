// The library: every screenshot and its settings, kept in this computer's IndexedDB.
import type { Blog } from './blog';
import type { Item, Shot } from './cards';

type SavedItem = Omit<Item, 'shots'> & { shots: Omit<Shot, 'url' | 'thumbUrl'>[] };

const ask = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let db: Promise<IDBDatabase> | undefined;
function open() {
  return (db ??= (() => {
    const r = indexedDB.open('screenshot-cards', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('items', { keyPath: 'id' }); r.result.createObjectStore('meta'); };
    return ask(r);
  })());
}

let saved = new Map<string, Item>(); // what is on disk, to write only what changed

export async function loadLibrary(): Promise<Item[]> {
  navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear it when space runs low
  const tx = (await open()).transaction(['items', 'meta']);
  const [rows, order] = await Promise.all([ask<SavedItem[]>(tx.objectStore('items').getAll()), ask<string[] | undefined>(tx.objectStore('meta').get('order'))]);
  const place = new Map((order ?? []).map((id, i) => [id, i]));
  const items = rows
    .sort((a, b) => (place.get(a.id) ?? Infinity) - (place.get(b.id) ?? Infinity) || 0)
    .map(it => ({ ...it, shots: it.shots.map(s => ({ ...s, url: URL.createObjectURL(s.blob), thumbUrl: URL.createObjectURL(s.thumb) })) }));
  saved = new Map(items.map(it => [it.id, it]));
  return items;
}

export async function saveLibrary(items: Item[]) {
  const tx = (await open()).transaction(['items', 'meta'], 'readwrite');
  const done = new Promise<void>((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error); });
  const store = tx.objectStore('items'), now = new Map(items.map(it => [it.id, it]));
  for (const it of items) {
    if (saved.get(it.id) === it) continue;
    store.put({ ...it, shots: it.shots.map(({ url: _u, thumbUrl: _t, ...s }) => s) } satisfies SavedItem);
  }
  for (const id of saved.keys()) if (!now.has(id)) store.delete(id);
  tx.objectStore('meta').put(items.map(it => it.id), 'order');
  await done;
  saved = now;
}

/** Blog drafts are small, so they are kept as one list. */
export async function loadBlogs(): Promise<Blog[]> {
  return (await ask<Blog[] | undefined>((await open()).transaction('meta').objectStore('meta').get('blogs'))) ?? [];
}
export async function saveBlogs(blogs: Blog[]) {
  await ask((await open()).transaction('meta', 'readwrite').objectStore('meta').put(blogs, 'blogs'));
}
