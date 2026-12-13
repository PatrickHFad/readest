import { NextResponse } from 'next/server';
import { validateUserAndToken } from '@/utils/access';
import { googleAuthUrl, type YoutubeAction } from '@/utils/readproYoutube';
import { addVideos, callbackUrl, removeVideos, ytAdmin, ytConfig } from '@/libs/readproYoutube';

// ReadPro: liga a conta do YouTube e mantém a playlist "ReadPro" igual à fila.

const VIDEO_ID = /^[\w-]{6,20}$/;

export async function POST(req: Request) {
  const { user } = await validateUserAndToken(req.headers.get('authorization'));
  if (!user) return NextResponse.json({ error: 'Entre na sua conta' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as {
    action?: YoutubeAction;
    videoIds?: unknown;
  };
  const ids = (Array.isArray(body.videoIds) ? body.videoIds : [])
    .filter((id): id is string => typeof id === 'string' && VIDEO_ID.test(id))
    .slice(0, 50);

  const { data: row } = await ytAdmin()
    .select('refresh_token, playlist_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (body.action === 'status')
    return NextResponse.json({ connected: !!row?.refresh_token, available: !!ytConfig().clientId });

  if (body.action === 'connect') {
    const { clientId } = ytConfig();
    if (!clientId) return NextResponse.json({ error: 'YouTube não configurado' }, { status: 503 });
    const state = crypto.randomUUID();
    await ytAdmin().upsert({
      user_id: user.id,
      oauth_state: state,
      updated_at: new Date().toISOString(),
    });
    const origin = new URL(req.url).origin;
    return NextResponse.json({ url: googleAuthUrl(clientId, callbackUrl(origin), state) });
  }

  if (!row?.refresh_token || !row.playlist_id) return NextResponse.json({ connected: false });
  try {
    if (body.action === 'add') await addVideos(row.refresh_token, row.playlist_id, ids);
    else if (body.action === 'remove') await removeVideos(row.refresh_token, row.playlist_id, ids);
    else return NextResponse.json({ error: 'Ação inválida' }, { status: 400 });
    return NextResponse.json({ connected: true });
  } catch (e) {
    console.error('readpro youtube', e);
    return NextResponse.json({ error: 'YouTube não respondeu' }, { status: 502 });
  }
}
