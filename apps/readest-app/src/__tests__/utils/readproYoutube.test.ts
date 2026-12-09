import { describe, expect, it } from 'vitest';
import { googleAuthUrl, youtubeQueueIds } from '@/utils/readproYoutube';
import type { StudyItem } from '@/utils/readpro';

const v = (p: Partial<StudyItem>): StudyItem =>
  ({ kind: 'video', provider: 'youtube', status: 'fila', video_id: 'a', ...p }) as StudyItem;

describe('youtubeQueueIds', () => {
  it('keeps only YouTube videos still to watch, once each', () => {
    const ids = youtubeQueueIds([
      v({ video_id: 'a', status: 'ativo' }),
      v({ video_id: 'b', status: 'fila' }),
      v({ video_id: 'a', status: 'fila' }),
      v({ video_id: 'c', status: 'feito' }),
      v({ video_id: 'd', rating: 'nao' }),
      v({ video_id: 't1', provider: 'ted' }),
      { kind: 'book', status: 'ativo', video_id: null } as StudyItem,
    ]);
    expect(ids).toEqual(['a', 'b']);
  });
});

describe('googleAuthUrl', () => {
  it('asks offline access to the YouTube scope with the given state', () => {
    const u = new URL(googleAuthUrl('cid', 'https://x.app/api/readpro/youtube/callback', 'st'));
    expect(u.origin + u.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(u.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/youtube');
    expect(u.searchParams.get('access_type')).toBe('offline');
    expect(u.searchParams.get('prompt')).toBe('consent');
    expect(u.searchParams.get('state')).toBe('st');
    expect(u.searchParams.get('redirect_uri')).toBe('https://x.app/api/readpro/youtube/callback');
  });
});
