import { describe, expect, test, vi } from 'vitest';

vi.mock('@/utils/supabase', () => ({ supabase: {} }));

import { parseVideoUrl, pickForMinutes, type StudyItem } from '@/utils/readpro';

const item = (over: Partial<StudyItem>): StudyItem => ({
  id: Math.random().toString(),
  user_id: 'u',
  kind: 'video',
  book_hash: null,
  title: 't',
  subtitle: null,
  url: null,
  provider: 'youtube',
  video_id: 'x',
  thumb: null,
  duration_sec: null,
  progress_sec: 0,
  status: 'ativo',
  trail: null,
  notes: null,
  created_at: '',
  updated_at: '',
  done_at: null,
  ...over,
});

describe('parseVideoUrl', () => {
  test.each([
    ['https://www.youtube.com/watch?v=qp0HIF3SfI4&t=10', 'qp0HIF3SfI4'],
    ['https://youtu.be/qp0HIF3SfI4?si=abc', 'qp0HIF3SfI4'],
    ['https://m.youtube.com/shorts/qp0HIF3SfI4', 'qp0HIF3SfI4'],
  ])('YouTube %s', (url, id) => {
    expect(parseVideoUrl(url)).toEqual({
      provider: 'youtube',
      id,
      url: `https://www.youtube.com/watch?v=${id}`,
    });
  });

  test('TED', () => {
    expect(
      parseVideoUrl(
        'https://www.ted.com/talks/simon_sinek_how_great_leaders_inspire_action?language=pt',
      ),
    ).toEqual({
      provider: 'ted',
      id: 'simon_sinek_how_great_leaders_inspire_action',
      url: 'https://www.ted.com/talks/simon_sinek_how_great_leaders_inspire_action',
    });
  });

  test.each(['nada', 'https://vimeo.com/123', 'https://www.youtube.com/'])('recusa %s', (url) => {
    expect(parseVideoUrl(url)).toBeNull();
  });
});

describe('pickForMinutes', () => {
  test('vídeo ativo que cabe no tempo ganha do livro', () => {
    const video = item({ duration_sec: 540 });
    const book = item({ kind: 'book', book_hash: 'h' });
    expect(pickForMinutes([book, video], 10)).toBe(video);
  });

  test('vídeo longo demais dá lugar ao livro ativo', () => {
    const video = item({ duration_sec: 1800 });
    const book = item({ kind: 'book', book_hash: 'h' });
    expect(pickForMinutes([video, book], 5)).toBe(book);
  });

  test('sem nada ativo, pega o primeiro da fila', () => {
    const later = item({ status: 'fila' });
    expect(pickForMinutes([item({ status: 'feito' }), later], 10)).toBe(later);
  });
});
