'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import ReadProTabBar from '@/components/readpro/TabBar';
import { useStudy } from '@/components/readpro/useStudy';
import { useEnv } from '@/context/EnvContext';
import { LuBookOpen, LuLayers } from 'react-icons/lu';
import { ACCENT, ACCENT_BG, EmptyState, PageHeader, PageShell } from '@/components/readpro/ui';
import {
  buildSession,
  listCards,
  nextState,
  saveCard,
  type StudyCard,
} from '@/utils/readproCards';

type Slot = { card: StudyCard; review: boolean };

export default function CardsPage() {
  const router = useRouter();
  const { envConfig } = useEnv();
  const { user, books } = useStudy();
  const [cards, setCards] = useState<StudyCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [extra, setExtra] = useState(0);
  const [queue, setQueue] = useState<Slot[]>([]);
  const [pos, setPos] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setCards(await listCards());
    } catch {
      setError('Sem conexão com a sua conta agora.');
    }
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  const session = useMemo(() => (cards ? buildSession(cards, extra) : null), [cards, extra]);

  // A fila da sessão é fixada ao abrir (ou ao pedir mais), para não mudar no meio.
  useEffect(() => {
    if (!session) return;
    setQueue([
      ...session.due.map((card) => ({ card, review: true })),
      ...session.fresh.map((card) => ({ card, review: false })),
    ]);
    setPos(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards === null, extra]);

  const slot = queue[pos];
  const done = queue.length > 0 && pos >= queue.length;

  const answer = async (a: 'guardar' | 'visto' | 'lembrei' | 'esqueci') => {
    if (!slot) return;
    const patch = nextState(slot.card, a);
    setPos((p) => p + 1);
    setCards((all) => all?.map((c) => (c.id === slot.card.id ? { ...c, ...patch } : c)) ?? all);
    try {
      await saveCard(slot.card.id, patch);
    } catch {
      setNotice('Não deu para salvar agora.');
    }
  };

  const openInBook = async (card: StudyCard) => {
    const book = books.find((b) => b.hash === card.book_hash);
    const appService = await envConfig.getAppService();
    if (book && (await appService.isBookAvailable(book))) {
      const cfi = card.cfi ? `&cfi=${encodeURIComponent(card.cfi)}` : '';
      window.location.assign(`/reader?ids=${card.book_hash}${cfi}`);
    } else {
      setNotice('Esse livro não está neste aparelho. Toque nele na estante para baixar.');
    }
  };

  const fold = (title: string) => title.replace(/\s*\(.*\)\s*$/, '');

  return (
    <div className='full-height bg-base-100 text-base-content flex flex-col'>
      <PageShell>
        <PageHeader eyebrow='ReadPro' title='Cards' subtitle='Uma ideia por vez, dos livros que você leu.' />

        {!user && (
          <EmptyState Icon={LuLayers} title='Entre na sua conta' text='Seus cards ficam guardados nela.'>
            <button
              type='button'
              className={`btn w-full border-0 ${ACCENT_BG}`}
              onClick={() => router.push('/auth?redirect=/cards')}
            >
              Entrar
            </button>
          </EmptyState>
        )}
        {error && <p className='text-error text-sm'>{error}</p>}
        {user && !cards && !error && <p className='text-base-content/60 text-sm'>Carregando…</p>}

        {cards && cards.length === 0 && (
          <EmptyState
            Icon={LuLayers}
            title='Nenhum card ainda'
            text='Os cards aparecem aqui quando um livro ganha resumo.'
          />
        )}

        {cards && cards.length > 0 && queue.length === 0 && (
          <EmptyState
            Icon={LuLayers}
            title='Nada para hoje'
            text={
              session?.freshLeft
                ? 'Você já viu os cards de hoje.'
                : 'Você já viu todos os cards. As revisões voltam no dia marcado.'
            }
          >
            {!!session?.freshLeft && (
              <button type='button' className={`btn w-full border-0 ${ACCENT_BG}`} onClick={() => setExtra((e) => e + 5)}>
                Mais 5 cards
              </button>
            )}
          </EmptyState>
        )}

        {slot && (
          <div className='flex flex-col'>
            <div className='mb-4 flex gap-1'>
              {queue.map((s, i) => (
                <div
                  key={s.card.id}
                  className={`h-1 flex-1 rounded-full ${i < pos ? 'bg-[#2F7A66]' : i === pos ? 'bg-[#2F7A66]/50' : 'bg-base-300'}`}
                />
              ))}
            </div>
            <article className='eink-bordered bg-base-200 rounded-2xl p-5'>
              <p className='text-base-content/60 mb-1 text-xs'>
                {slot.review ? 'Revisão · ' : ''}
                {fold(slot.card.book_title)}
              </p>
              <h2 className='mb-3 text-xl font-semibold leading-snug'>{slot.card.title}</h2>
              <p className='mb-4 text-base leading-relaxed'>{slot.card.body}</p>
              {slot.card.pratica && (
                <div className='bg-base-100 eink-bordered mb-4 rounded-xl p-3'>
                  <p className={`mb-1 text-xs font-semibold uppercase ${ACCENT}`}>Na prática</p>
                  <p className='text-sm leading-relaxed'>{slot.card.pratica}</p>
                </div>
              )}
              <button
                type='button'
                className={`btn btn-ghost btn-sm gap-1 px-0 ${ACCENT}`}
                onClick={() => void openInBook(slot.card)}
              >
                <LuBookOpen size={16} /> Ler no livro
              </button>
            </article>
            <div className='mt-4 grid grid-cols-2 gap-2'>
              {slot.review ? (
                <>
                  <button type='button' className='btn eink-bordered' onClick={() => void answer('esqueci')}>
                    Não lembrei
                  </button>
                  <button type='button' className={`btn border-0 ${ACCENT_BG}`} onClick={() => void answer('lembrei')}>
                    Lembrei
                  </button>
                </>
              ) : (
                <>
                  <button type='button' className='btn eink-bordered' onClick={() => void answer('guardar')}>
                    Rever depois
                  </button>
                  <button type='button' className={`btn border-0 ${ACCENT_BG}`} onClick={() => void answer('visto')}>
                    Próximo
                  </button>
                </>
              )}
            </div>
            <p className='text-base-content/50 mt-2 text-center text-xs'>
              {pos + 1} de {queue.length}
            </p>
          </div>
        )}

        {done && (
          <EmptyState Icon={LuLayers} title='Pronto por hoje' text='Os cards marcados voltam em 3, 7 e 30 dias.'>
            {!!session?.freshLeft && (
              <button type='button' className={`btn w-full border-0 ${ACCENT_BG}`} onClick={() => setExtra((e) => e + 5)}>
                Mais 5 cards
              </button>
            )}
          </EmptyState>
        )}

        {notice && <p className='text-base-content/70 mt-3 text-xs'>{notice}</p>}
      </PageShell>
      <ReadProTabBar active='cards' />
    </div>
  );
}
