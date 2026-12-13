import type { StudyItem } from '@/utils/readpro';
import { getAccessToken } from '@/utils/access';

// ReadPro: os vídeos do YouTube da fila também entram numa playlist privada
// "ReadPro" da conta do leitor; baixada uma vez no app do YouTube (Premium),
// o que entra nela depois tende a baixar sozinho.

export const YOUTUBE_SCOPE = 'https://www.googleapis.com/auth/youtube';

export const googleAuthUrl = (clientId: string, redirectUri: string, state: string) => {
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: YOUTUBE_SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    state,
  }).toString();
  return u.toString();
};

/** Vídeos do YouTube ainda por assistir, sem repetição. */
export const youtubeQueueIds = (items: StudyItem[]) => [
  ...new Set(
    items
      .filter(
        (i) =>
          i.kind === 'video' &&
          i.provider === 'youtube' &&
          i.status !== 'feito' &&
          i.rating !== 'nao' &&
          i.video_id,
      )
      .map((i) => i.video_id as string),
  ),
];

export type YoutubeAction = 'status' | 'connect' | 'add' | 'remove';

/** Chama o servidor; falha em silêncio (a playlist é um extra, não trava a fila). */
export const youtubeSync = async (
  action: YoutubeAction,
  videoIds: string[] = [],
): Promise<{ connected?: boolean; available?: boolean; url?: string } | null> => {
  try {
    const token = await getAccessToken();
    if (!token) return null;
    const res = await fetch('/api/readpro/youtube', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ action, videoIds }),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
};
