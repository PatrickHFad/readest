import type { User } from '@supabase/supabase-js';
import { supabase } from '@/utils/supabase';

// ReadPro: discussion of book passages between readers of the same server.
// Readers never share files: each one uploads their own copy, and the comments
// are grouped by a key built from the title and the first author, so two
// readers with different files of the same book meet in the same discussion.

export interface BookComment {
  id: string;
  user_id: string;
  author_name: string;
  book_key: string;
  book_hash: string | null;
  book_title: string | null;
  cfi: string | null;
  quote: string | null;
  body: string;
  created_at: string;
}

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const firstAuthor = (author: string | undefined | null) =>
  (author ?? '').split(/[,;&]| e | and /i)[0] ?? '';

export const getDiscussionBookKey = (title: string | undefined | null, author?: string | null) =>
  `${normalize(title ?? '')}|${normalize(firstAuthor(author))}`;

export const getCommentAuthorName = (user: User | null) => {
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const name = [meta['full_name'], meta['name'], meta['display_name']].find(
    (value): value is string => typeof value === 'string' && value.trim().length > 0,
  );
  if (name) return name.trim().slice(0, 80);
  const email = user?.email ?? '';
  return (email.split('@')[0] || 'Leitor').slice(0, 80);
};

const COLUMNS = 'id,user_id,author_name,book_key,book_hash,book_title,cfi,quote,body,created_at';

export const listBookComments = async (bookKey: string): Promise<BookComment[]> => {
  const { data, error } = await supabase
    .from('book_comments')
    .select(COLUMNS)
    .eq('book_key', bookKey)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data ?? []) as BookComment[];
};

export interface NewBookComment {
  authorName: string;
  bookKey: string;
  bookHash?: string;
  bookTitle?: string;
  cfi?: string;
  quote?: string;
  body: string;
}

export const addBookComment = async (comment: NewBookComment): Promise<BookComment> => {
  const { data, error } = await supabase
    .from('book_comments')
    .insert({
      author_name: comment.authorName,
      book_key: comment.bookKey,
      book_hash: comment.bookHash ?? null,
      book_title: comment.bookTitle ?? null,
      cfi: comment.cfi ?? null,
      quote: comment.quote ? comment.quote.slice(0, 2000) : null,
      body: comment.body.slice(0, 4000),
    })
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return data as BookComment;
};

export const deleteBookComment = async (id: string) => {
  const { error } = await supabase
    .from('book_comments')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
};

const normalizeQuote = (value: string | null | undefined) => normalize(value ?? '');

// A comment belongs to the selected passage when their quotes overlap: the
// same text, or one contained in the other. Positions are not compared,
// because each reader's file paginates differently.
export const isSamePassage = (comment: BookComment, quote: string | undefined) => {
  if (!quote || !comment.quote) return false;
  const a = normalizeQuote(comment.quote);
  const b = normalizeQuote(quote);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
};
