import { describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/supabase', () => ({ supabase: {} }));

import { buildSession, nextState, type StudyCard } from '@/utils/readproCards';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-09T15:00:00Z');

const card = (o: Partial<StudyCard>): StudyCard => ({
  id: Math.random().toString(),
  book_hash: 'h',
  book_title: 'Livro',
  ord: 0,
  title: 't',
  body: 'b',
  pratica: null,
  cfi: null,
  step: 0,
  due_at: null,
  seen_at: null,
  ...o,
});

describe('nextState', () => {
  it('guarda um card novo para daqui a 3 dias', () => {
    const s = nextState(card({}), 'guardar', NOW);
    expect(s.step).toBe(1);
    expect(Date.parse(s.due_at!) - NOW).toBe(3 * DAY);
    expect(s.seen_at).not.toBeNull();
  });

  it('lembrei avança 3 → 7 → 30 dias e depois encerra', () => {
    const s2 = nextState(card({ step: 1 }), 'lembrei', NOW);
    expect(Date.parse(s2.due_at!) - NOW).toBe(7 * DAY);
    const s3 = nextState(card({ step: 2 }), 'lembrei', NOW);
    expect(Date.parse(s3.due_at!) - NOW).toBe(30 * DAY);
    expect(nextState(card({ step: 3 }), 'lembrei', NOW).due_at).toBeNull();
  });

  it('esqueci volta para 3 dias', () => {
    const s = nextState(card({ step: 3 }), 'esqueci', NOW);
    expect(s.step).toBe(1);
    expect(Date.parse(s.due_at!) - NOW).toBe(3 * DAY);
  });

  it('visto não agenda revisão', () => {
    expect(nextState(card({}), 'visto', NOW).due_at).toBeNull();
  });
});

describe('buildSession', () => {
  it('põe revisões vencidas antes e limita os novos a 5 por dia', () => {
    const cards = [
      card({ due_at: new Date(NOW - DAY).toISOString(), step: 1, seen_at: 'x' }),
      card({ due_at: new Date(NOW + DAY).toISOString(), step: 1, seen_at: 'x' }),
      ...Array.from({ length: 8 }, (_, i) => card({ ord: i })),
    ];
    const s = buildSession(cards, 0, NOW);
    expect(s.due).toHaveLength(1);
    expect(s.fresh).toHaveLength(5);
    expect(s.freshLeft).toBe(8);
  });
});
