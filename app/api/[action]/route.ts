import { capture, open, status } from '@/lib/browser';
import { write } from '@/lib/writer';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  // These routes control a signed-in browser, so only this page on this computer may call them.
  const host = (req.headers.get('host') ?? '').replace(/:\d+$/, '');
  if (!['localhost', '127.0.0.1'].includes(host) || req.headers.get('sec-fetch-site') !== 'same-origin')
    return Response.json({ error: 'Not allowed.' }, { status: 403 });
  try {
    const { action } = await params, body = await req.json();
    if (action === 'status') return Response.json(await status());
    if (action === 'open') return Response.json((await open()) ?? {});
    if (action === 'capture') return Response.json(await capture(str(body.tab, 100)));
    if (action === 'copy') {
      const image = str(body.image, 8_000_000);
      return Response.json(await write({
        widget: str(body.widget, 200), tab: str(body.tab, 100), text: str(body.text, 4000),
        image: image.startsWith('data:image/png;base64,') ? image : undefined,
      }));
    }
    return Response.json({ error: 'Unknown action.' }, { status: 404 });
  } catch (e) {
    const err = e as Error;
    return Response.json({ error: err.name === 'TimeoutError' ? 'SociableKIT did not respond in time. Try again.' : err.message.split('\n')[0] }, { status: 500 });
  }
}
