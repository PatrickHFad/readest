import { describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/supabase', () => ({ supabase: {} }));

import { getDiscussionBookKey, isSamePassage, type BookComment } from '@/utils/discussion';

const comment = (quote: string | null): BookComment => ({
  id: '1',
  user_id: 'u',
  author_name: 'A',
  book_key: 'k',
  book_hash: null,
  book_title: null,
  cfi: null,
  quote,
  body: 'b',
  created_at: '2026-12-07T00:00:00Z',
});

describe('getDiscussionBookKey', () => {
  it('groups editions of the same book regardless of accents and case', () => {
    expect(getDiscussionBookKey('O Poder do Hábito', 'Charles Duhigg')).toBe(
      getDiscussionBookKey('o poder do habito', 'CHARLES DUHIGG'),
    );
  });

  it('uses only the first author', () => {
    expect(getDiscussionBookKey('Livro', 'Ana Souza, Bruno Lima')).toBe(
      getDiscussionBookKey('Livro', 'Ana Souza'),
    );
  });

  it('separates different books', () => {
    expect(getDiscussionBookKey('Livro A', 'X')).not.toBe(getDiscussionBookKey('Livro B', 'X'));
  });
});

describe('isSamePassage', () => {
  it('matches the same quote with different spacing and accents', () => {
    expect(isSamePassage(comment('A fé  é luz.'), 'a fe e luz')).toBe(true);
  });

  it('matches when one quote contains the other', () => {
    expect(isSamePassage(comment('a fé é luz para o caminho'), 'é luz')).toBe(true);
  });

  it('rejects unrelated quotes and book-wide comments', () => {
    expect(isSamePassage(comment('outro trecho'), 'a fé é luz')).toBe(false);
    expect(isSamePassage(comment(null), 'a fé é luz')).toBe(false);
  });
});
