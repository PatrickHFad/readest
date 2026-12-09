import { supabase } from '@/utils/supabase';

// Cards de estudo: uma ideia por card, escritos fora do app e guardados na
// conta de cada pessoa. A revisão segue intervalos fixos de 3, 7 e 30 dias.

export interface StudyCard {
  id: string;
  book_hash: string;
  book_title: string;
  ord: number;
  title: string;
  body: string;
  pratica: string | null;
  cfi: string | null;
  step: number;
  due_at: string | null;
  seen_at: string | null;
}

export const DAILY_NEW = 5;
export const REVIEW_DAYS = [3, 7, 30];

const DAY = 24 * 60 * 60 * 1000;
const table = () => supabase.from('readpro_cards');

export const listCards = async (): Promise<StudyCard[]> => {
  const { data, error } = await table().select('*').order('ord').order('book_title');
  if (error) throw error;
  return (data ?? []) as StudyCard[];
};

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** Monta a sessão: revisões vencidas primeiro, depois cards novos até a cota do dia. */
export const buildSession = (cards: StudyCard[], extra = 0, now = Date.now()) => {
  const due = cards
    .filter((c) => c.due_at && Date.parse(c.due_at) <= now)
    .sort((a, b) => Date.parse(a.due_at!) - Date.parse(b.due_at!));
  const seenToday = cards.filter(
    (c) => c.seen_at && Date.parse(c.seen_at) >= startOfToday(),
  ).length;
  const room = Math.max(0, DAILY_NEW + extra - seenToday);
  // Alterna os livros para não passar 5 cards seguidos do mesmo.
  const fresh = cards
    .filter((c) => !c.seen_at)
    .sort((a, b) => a.ord - b.ord || a.book_title.localeCompare(b.book_title));
  return { due, fresh: fresh.slice(0, room), freshLeft: fresh.length };
};

/** Próximo estado do card conforme a resposta. */
export const nextState = (
  card: StudyCard,
  answer: 'guardar' | 'visto' | 'lembrei' | 'esqueci',
  now = Date.now(),
): Pick<StudyCard, 'step' | 'due_at' | 'seen_at'> => {
  const seen_at = card.seen_at ?? new Date(now).toISOString();
  const at = (days: number) => new Date(now + days * DAY).toISOString();
  if (answer === 'visto') return { step: card.step, due_at: null, seen_at };
  if (answer === 'guardar' || answer === 'esqueci')
    return { step: 1, due_at: at(REVIEW_DAYS[0]!), seen_at };
  const step = card.step + 1;
  return step > REVIEW_DAYS.length
    ? { step, due_at: null, seen_at }
    : { step, due_at: at(REVIEW_DAYS[step - 1]!), seen_at };
};

export const saveCard = async (id: string, patch: Partial<StudyCard>) => {
  const { error } = await table().update(patch).eq('id', id);
  if (error) throw error;
};
