import { addFeature, deleteFeature, featureState, reopenList, siteFeatures } from '@/lib/admin';
import { capture, closeQueue, open, openWidget, status, widgets } from '@/lib/browser';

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
    if (action === 'widgets') return Response.json(await widgets());
    if (action === 'widget') return Response.json(await openWidget(str(body.id, 20)));
    if (action === 'finish') return Response.json((await closeQueue()) ?? {});
    if (action === 'feature') return Response.json(await addFeature({
      widget: str(body.widget, 200), title: str(body.title, 500), description: str(body.description, 5000), image: str(body.image, 40_000_000), name: str(body.name, 200), last: str(body.last, 500),
    }));
    if (action === 'feature-state') return Response.json(await featureState(str(body.widget, 200), str(body.title, 500)));
    if (action === 'feature-list') return Response.json((await reopenList(str(body.widget, 200))) ?? {});
    if (action === 'site-features') return Response.json(await siteFeatures(str(body.widget, 200)));
    if (action === 'site-delete') return Response.json(await deleteFeature(str(body.widget, 200), str(body.key, 2000)));
    if (action === 'capture') return Response.json(await capture(str(body.tab, 100)));
    return Response.json({ error: 'Unknown action.' }, { status: 404 });
  } catch (e) {
    const err = e as Error;
    return Response.json({ error: err.name === 'TimeoutError' ? 'SociableKIT did not respond in time. Try again.' : err.message.split('\n')[0] }, { status: 500 });
  }
}
