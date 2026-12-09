import { NextResponse } from 'next/server';
import { callbackUrl, createPlaylist, exchangeCode, ytAdmin } from '@/libs/readproYoutube';

// Volta do Google: troca o código pelo refresh token, cria a playlist e devolve para /videos.

export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (r: string) => NextResponse.redirect(`${url.origin}/videos?yt=${r}`);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state) return back('cancelado');

  const { data: row } = await ytAdmin()
    .select('user_id, refresh_token, playlist_id')
    .eq('oauth_state', state)
    .maybeSingle();
  if (!row) return back('erro');
  try {
    const tokens = await exchangeCode(code, callbackUrl(url.origin));
    const refresh = tokens.refresh_token ?? row.refresh_token;
    if (!refresh) return back('erro');
    const playlist = row.playlist_id ?? (await createPlaylist(refresh));
    await ytAdmin()
      .update({
        refresh_token: refresh,
        playlist_id: playlist,
        oauth_state: null,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', row.user_id);
    return back('ok');
  } catch (e) {
    console.error('readpro youtube callback', e);
    return back('erro');
  }
}
