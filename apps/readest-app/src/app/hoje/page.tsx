'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import ReadProTabBar from '@/components/readpro/TabBar';
import SwapPanel from '@/components/readpro/SwapPanel';
import { useStudy } from '@/components/readpro/useStudy';
import { useEnv } from '@/context/EnvContext';
import { LuBookOpen, LuCoffee, LuGraduationCap, LuMountain, LuPlay, LuPlus } from 'react-icons/lu';
import {
  ACCENT,
  ACCENT_BG,
  Card,
  Cover,
  EmptyState,
  PageHeader,
  PageShell,
  Progress,
  SectionTitle,
  Thumb,
} from '@/components/readpro/ui';
import type { Book } from '@/types/book';
import {
  MAX_ACTIVE,
  countActive,
  ensureBookItem,
  formatMinutes,
  isQueueFull,
  pickForMinutes,
  removeItem,
  updateItem,
  type StudyItem,
} from '@/utils/readpro';

const percent = (book?: Book) =>
  book?.progress && book.progress[1] > 0
    ? Math.round((book.progress[0] / book.progress[1]) * 100)
    : 0;

export default function HojePage() {
  const router = useRouter();
  const { envConfig } = useEnv();
  const { user, items, setItems, books, loading, error, reload } = useStudy();
  const [notice, setNotice] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [swapFor, setSwapFor] = useState<StudyItem | null>(null);

  const bookByHash = useMemo(() => new Map(books.map((b) => [b.hash, b])), [books]);
  const active = items.filter((i) => i.status === 'ativo');
  const queued = items.filter((i) => i.status === 'fila');
  const lastBook = [...books]
    .filter((b) => percent(b) > 0)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const lastVideo = items
    .filter((i) => i.kind === 'video' && i.status !== 'feito' && i.progress_sec > 0)
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0];
  const continueVideo =
    lastVideo && (!lastBook || Date.parse(lastVideo.updated_at) > lastBook.updatedAt)
      ? lastVideo
      : null;

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const openBook = async (book: Book | undefined) => {
    if (!book) return flash('Esse livro não está neste aparelho. Abra pela estante.');
    const appService = await envConfig.getAppService();
    // Carga completa: o leitor precisa das próprias regras de isolamento.
    if (await appService.isBookAvailable(book)) window.location.assign(`/reader?ids=${book.hash}`);
    else {
      flash('Esse livro está na nuvem: toque nele na estante para baixar.');
      window.location.assign('/library');
    }
  };

  const openItem = (item: StudyItem) =>
    item.kind === 'video'
      ? window.location.assign(`/videos?id=${item.id}`)
      : openBook(bookByHash.get(item.book_hash ?? ''));

  const setStatus = async (item: StudyItem, status: StudyItem['status']) => {
    try {
      const updated = await updateItem(item.id, { status });
      setItems((all) => all.map((i) => (i.id === item.id ? updated : i)));
      if (status === 'feito') flash('Concluído. Um lugar abriu na sua fila.');
    } catch (e) {
      if (isQueueFull(e)) setSwapFor(item);
      else flash('Não deu para salvar agora.');
    }
  };

  const drop = async (item: StudyItem) => {
    await removeItem(item.id);
    setItems((all) => all.filter((i) => i.id !== item.id));
  };

  const addBook = async (book: Book) => {
    setAdding(false);
    try {
      const status = countActive(items) < MAX_ACTIVE ? 'ativo' : 'fila';
      await ensureBookItem(
        items,
        { hash: book.hash, title: book.title, author: book.author },
        status,
      );
      await reload();
      flash(status === 'ativo' ? 'Entrou na sua fila.' : 'Fila cheia: ficou em "Depois".');
    } catch {
      flash('Não deu para salvar agora.');
    }
  };

  const haveMinutes = (min: number) => {
    const pick = pickForMinutes(items, min);
    if (pick) return openItem(pick);
    if (lastBook) return openBook(lastBook);
    flash('Coloque um livro ou vídeo na sua fila primeiro.');
  };

  const media = (item: StudyItem, w = 56) => {
    const book = item.kind === 'book' ? bookByHash.get(item.book_hash ?? '') : undefined;
    return book ? <Cover book={book} w={w * 0.75} /> : <Thumb src={item.thumb} w={w * 1.5} />;
  };

  const progressOf = (item: StudyItem) =>
    item.kind === 'book'
      ? percent(bookByHash.get(item.book_hash ?? ''))
      : item.duration_sec
        ? Math.round((item.progress_sec / item.duration_sec) * 100)
        : 0;

  const notInItems = books.filter((b) => !items.some((i) => i.book_hash === b.hash));
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const dateLabel = now.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const SESSIONS = [
    { min: 5, label: 'Pausa rápida', Icon: LuCoffee },
    { min: 10, label: 'Aprender', Icon: LuGraduationCap },
    { min: 30, label: 'Aprofundar', Icon: LuMountain },
  ];

  return (
    <div className='full-height bg-base-100 text-base-content flex flex-col'>
      <PageShell>
        <PageHeader
          eyebrow={`ReadPro · ${dateLabel}`}
          title={`${greeting}!`}
          subtitle='Um pouco de conhecimento, todos os dias.'
        />

        {!user && (
          <EmptyState
            Icon={LuBookOpen}
            title='Entre na sua conta'
            text='Sua fila, vídeos e trilhas ficam guardados nela.'
          >
            <button
              type='button'
              className={`btn w-full border-0 ${ACCENT_BG}`}
              onClick={() => router.push('/auth?redirect=/hoje')}
            >
              Entrar
            </button>
          </EmptyState>
        )}

        {(continueVideo || lastBook) && (
          <section className='mb-8'>
            <SectionTitle>Continue de onde parou</SectionTitle>
            <Card className='flex items-center gap-4'>
              {continueVideo ? media(continueVideo, 64) : <Cover book={lastBook!} w={64} />}
              <div className='min-w-0 flex-1'>
                <p className='line-clamp-2 font-semibold leading-snug'>
                  {continueVideo?.title ?? lastBook?.title}
                </p>
                <p className='text-base-content/60 mb-2 truncate text-sm'>
                  {continueVideo
                    ? (continueVideo.subtitle ?? 'Vídeo')
                    : lastBook?.author || 'Livro'}
                </p>
                <Progress value={continueVideo ? progressOf(continueVideo) : percent(lastBook)} />
                <div className='mt-3 flex items-center justify-between gap-2'>
                  <span className='text-base-content/60 text-xs'>
                    {continueVideo
                      ? `Parou em ${formatMinutes(continueVideo.progress_sec) ?? '0 min'}`
                      : `${percent(lastBook)}% concluído`}
                  </span>
                  <button
                    type='button'
                    className={`btn btn-sm border-0 ${ACCENT_BG}`}
                    onClick={() => (continueVideo ? openItem(continueVideo) : openBook(lastBook))}
                  >
                    <LuPlay size={14} /> Continuar
                  </button>
                </div>
              </div>
            </Card>
          </section>
        )}

        <section className='mb-8'>
          <SectionTitle>Quanto tempo você tem?</SectionTitle>
          <div className='grid grid-cols-3 gap-3'>
            {SESSIONS.map(({ min, label, Icon }) => (
              <button
                key={min}
                type='button'
                onClick={() => haveMinutes(min)}
                className='eink-bordered bg-base-200 flex flex-col items-center rounded-2xl px-2 py-4 active:scale-95'
              >
                <Icon size={20} className={ACCENT} />
                <span className='mt-2 text-2xl font-bold leading-none'>{min}</span>
                <span className='text-base-content/60 text-xs'>minutos</span>
                <span className='mt-1 text-xs font-medium'>{label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className='mb-8'>
          <SectionTitle right={`${active.length} de ${MAX_ACTIVE} ativos`}>Minha fila</SectionTitle>
          {loading && <p className='text-base-content/60 text-sm'>Carregando…</p>}
          {error && <p className='text-error text-sm'>{error}</p>}
          {!loading && user && active.length === 0 && (
            <EmptyState
              Icon={LuBookOpen}
              title='Sua fila está vazia'
              text={`Escolha até ${MAX_ACTIVE} coisas para estudar agora. O resto espera em "Depois".`}
            />
          )}
          <ul className='flex flex-col gap-3'>
            {active.map((item) => (
              <li key={item.id}>
                <Card className='p-3'>
                  <button
                    type='button'
                    className='flex w-full items-center gap-3 text-left'
                    onClick={() => openItem(item)}
                  >
                    {media(item)}
                    <span className='min-w-0 flex-1'>
                      <span className='line-clamp-2 block font-medium leading-snug'>
                        {item.title}
                      </span>
                      <span className='text-base-content/60 mb-1.5 block truncate text-xs'>
                        {item.kind === 'video'
                          ? ['Vídeo', formatMinutes(item.duration_sec)].filter(Boolean).join(' · ')
                          : progressOf(item) > 0
                            ? `Livro · ${progressOf(item)}% concluído`
                            : 'Livro · Não iniciado'}
                        {item.trail ? ` · ${item.trail}` : ''}
                      </span>
                      <Progress value={progressOf(item)} />
                    </span>
                  </button>
                  <div className='mt-2 flex justify-end gap-1'>
                    <button
                      type='button'
                      className='btn btn-ghost btn-xs'
                      onClick={() => setStatus(item, 'fila')}
                    >
                      Pausar
                    </button>
                    <button
                      type='button'
                      className={`btn btn-ghost btn-xs ${ACCENT}`}
                      onClick={() => setStatus(item, 'feito')}
                    >
                      Terminei
                    </button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
          {user && (
            <div className='mt-3 grid grid-cols-2 gap-3'>
              <button
                type='button'
                className='btn eink-bordered btn-sm bg-base-200 border-0'
                onClick={() => setAdding((v) => !v)}
              >
                <LuPlus size={16} /> Livro
              </button>
              <button
                type='button'
                className='btn eink-bordered btn-sm bg-base-200 border-0'
                onClick={() => window.location.assign('/videos')}
              >
                <LuPlus size={16} /> Vídeo
              </button>
            </div>
          )}
          {adding && (
            <ul className='eink-bordered bg-base-200 mt-3 max-h-72 overflow-y-auto rounded-2xl'>
              {notInItems.length === 0 && (
                <li className='p-4 text-sm'>Todos os livros já estão na fila.</li>
              )}
              {notInItems.map((b) => (
                <li key={b.hash}>
                  <button
                    type='button'
                    className='flex w-full items-center gap-3 p-3 text-left text-sm'
                    onClick={() => addBook(b)}
                  >
                    <Cover book={b} w={32} />
                    <span className='min-w-0 flex-1 truncate'>{b.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {queued.length > 0 && (
          <section>
            <SectionTitle right={`${queued.length}`}>Depois</SectionTitle>
            <ul className='flex flex-col'>
              {queued.map((item) => (
                <li
                  key={item.id}
                  className='border-base-300 flex items-center gap-2 border-b py-2 last:border-0'
                >
                  <span className='min-w-0 flex-1 truncate text-sm'>{item.title}</span>
                  <button type='button' className='btn btn-ghost btn-xs' onClick={() => drop(item)}>
                    Apagar
                  </button>
                  <button
                    type='button'
                    className={`btn btn-ghost btn-xs ${ACCENT}`}
                    onClick={() => setStatus(item, 'ativo')}
                  >
                    Estudar agora
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </PageShell>
      {notice && (
        <div className='bg-base-content text-base-100 fixed inset-x-4 bottom-24 z-50 rounded-xl p-3 text-center text-sm'>
          {notice}
        </div>
      )}
      {swapFor && (
        <SwapPanel
          incoming={swapFor}
          active={active}
          onCancel={() => setSwapFor(null)}
          onDone={(changed) => {
            setSwapFor(null);
            setItems((all) => all.map((i) => changed.find((c) => c.id === i.id) ?? i));
          }}
        />
      )}
      <ReadProTabBar active='hoje' />
    </div>
  );
}
