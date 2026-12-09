import { createSupabaseAdminClient } from '@/utils/supabase';

// Servidor: guarda o refresh token do Google só na tabela readpro_youtube
// (RLS sem políticas: só o servidor lê) e mexe na playlist "ReadPro".

const API = 'https://www.googleapis.com/youtube/v3';

export const ytConfig = () => ({
  clientId: process.env['GOOGLE_YT_CLIENT_ID'] || '',
  clientSecret: process.env['GOOGLE_YT_CLIENT_SECRET'] || '',
});

export const callbackUrl = (origin: string) => `${origin}/api/readpro/youtube/callback`;

const tokenRequest = async (params: Record<string, string>) => {
  const { clientId, clientSecret } = ytConfig();
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }),
  });
  if (!res.ok) throw new Error(`google token ${res.status}`);
  return (await res.json()) as { access_token: string; refresh_token?: string };
};

export const exchangeCode = (code: string, redirectUri: string) =>
  tokenRequest({ code, redirect_uri: redirectUri, grant_type: 'authorization_code' });

const accessToken = async (refreshToken: string) =>
  (await tokenRequest({ refresh_token: refreshToken, grant_type: 'refresh_token' })).access_token;

const yt = async (access: string, path: string, init: RequestInit = {}) => {
  const res = await fetch(`${API}/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${access}`, 'content-type': 'application/json' },
  });
  if (!res.ok) throw new Error(`youtube ${path.split('?')[0]} ${res.status}`);
  return res.status === 204 ? null : res.json();
};

export const createPlaylist = async (refreshToken: string) => {
  const access = await accessToken(refreshToken);
  const pl = await yt(access, 'playlists?part=snippet,status', {
    method: 'POST',
    body: JSON.stringify({
      snippet: { title: 'ReadPro', description: 'Vídeos da fila do ReadPro.' },
      status: { privacyStatus: 'private' },
    }),
  });
  return pl.id as string;
};

const playlistVideoItems = async (access: string, playlistId: string) => {
  const found: { id: string; videoId: string }[] = [];
  let page = '';
  do {
    const r = await yt(
      access,
      `playlistItems?part=snippet&maxResults=50&playlistId=${playlistId}${page ? `&pageToken=${page}` : ''}`,
    );
    for (const it of r.items ?? [])
      found.push({ id: it.id, videoId: it.snippet?.resourceId?.videoId });
    page = r.nextPageToken ?? '';
  } while (page);
  return found;
};

/** Põe na playlist os vídeos que ainda não estão lá. */
export const addVideos = async (refreshToken: string, playlistId: string, ids: string[]) => {
  const access = await accessToken(refreshToken);
  const have = new Set((await playlistVideoItems(access, playlistId)).map((i) => i.videoId));
  for (const videoId of ids.filter((id) => !have.has(id)))
    await yt(access, 'playlistItems?part=snippet', {
      method: 'POST',
      body: JSON.stringify({
        snippet: { playlistId, resourceId: { kind: 'youtube#video', videoId } },
      }),
    });
};

export const removeVideos = async (refreshToken: string, playlistId: string, ids: string[]) => {
  const access = await accessToken(refreshToken);
  const drop = (await playlistVideoItems(access, playlistId)).filter((i) =>
    ids.includes(i.videoId),
  );
  for (const it of drop) await yt(access, `playlistItems?id=${it.id}`, { method: 'DELETE' });
};

export const ytAdmin = () => createSupabaseAdminClient().from('readpro_youtube');
