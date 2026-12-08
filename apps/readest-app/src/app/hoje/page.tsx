'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import BookCover from '@/components/BookCover';
import ReadProTabBar from '@/components/readpro/TabBar';
import SwapPanel from '@/components/readpro/SwapPanel';
import { useStudy } from '@/components/readpro/useStudy';
import { useEnv } from '@/context/EnvContext';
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
      flash('Baixando o livro: toque nele na estante.');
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

  const thumb = (item: StudyItem) => {
    const book = item.kind === 'book' ? bookByHash.get(item.book_hash ?? '') : undefined;
    if (book) return <BookCover book={book} className='h-16 w-11 shrink-0' />;
    if (item.thumb)
      return <img src={item.thumb} alt='' className='h-12 w-20 shrink-0 rounded object-cover' />;
    return <div className='bg-base-300 h-12 w-20 shrink-0 rounded' />;
  };

  const notInItems = books.filter((b) => !items.some((i) => i.book_hash === b.hash));

  return (
    <div className='full-height bg-base-100 text-base-content flex flex-col'>
      <main
        className='flex-1 overflow-y-auto px-4 pb-6'
        style={{ paddingTop: 'max(env(safe-area-inset-top), 16px)' }}
      >
        <h1 className='mb-4 text-2xl font-bold'>Hoje</h1>

        {!user && (
          <button
            type='button'
            className='btn btn-contrast w-full'
            onClick={() => router.push('/auth?redirect=/hoje')}
          >
            Entrar na sua conta
          </button>
        )}

        {(continueVideo || lastBook) && (
          <section className='mb-6'>
            <h2 className='text-base-content/60 mb-2 text-sm font-semibold uppercase'>Continuar</h2>
            <button
              type='button'
              className='eink-bordered bg-base-200 flex w-full items-center gap-3 rounded-xl p-3 text-left'
              onClick={() => (continueVideo ? openItem(continueVideo) : openBook(lastBook))}
            >
              {continueVideo ? (
                thumb(continueVideo)
              ) : (
                <BookCover book={lastBook!} className='h-20 w-14 shrink-0' />
              )}
              <span className='min-w-0 flex-1'>
                <span className='line-clamp-2 block font-semibold'>
                  {continueVideo?.title ?? lastBook?.title}
                </span>
                <span className='text-base-content/60 block text-sm'>
                  {continueVideo
                    ? `Vídeo · parou em ${formatMinutes(continueVideo.progress_sec) ?? '0 min'}`
                    : `${percent(lastBook)}% lido`}
                </span>
              </span>
            </button>
          </section>
        )}

        <section className='mb-6'>
          <h2 className='text-base-content/60 mb-2 text-sm font-semibold uppercase'>Tenho</h2>
          <div className='flex gap-2'>
            {[5, 10, 30].map((m) => (
              <button
                key={m}
                type='button'
                className='btn eink-bordered flex-1'
                onClick={() => haveMinutes(m)}
              >
                {m} min
              </button>
            ))}
          </div>
        </section>

        <section className='mb-6'>
          <h2 className='text-base-content/60 mb-2 text-sm font-semibold uppercase'>
            Minha fila · {active.length}/{MAX_ACTIVE}
          </h2>
          {loading && <p className='text-base-content/60 text-sm'>Carregando…</p>}
          {error && <p className='text-error text-sm'>{error}</p>}
          {!loading && active.length === 0 && (
            <p className='text-base-content/60 text-sm'>
              Vazia. Coloque até {MAX_ACTIVE} coisas para estudar agora.
            </p>
          )}
          <ul className='flex flex-col gap-2'>
            {active.map((item) => (
              <li key={item.id} className='eink-bordered bg-base-200 rounded-xl p-3'>
                <button
                  type='button'
                  className='flex w-full items-center gap-3 text-left'
                  onClick={() => openItem(item)}
                >
                  {thumb(item)}
                  <span className='min-w-0 flex-1'>
                    <span className='line-clamp-2 block font-medium'>{item.title}</span>
                    <span className='text-base-content/60 block text-xs'>
                      {item.kind === 'video'
                        ? `Vídeo${item.duration_sec ? ` · ${formatMinutes(item.duration_sec)}` : ''}`
                        : `Livro · ${percent(bookByHash.get(item.book_hash ?? ''))}%`}
                      {item.trail ? ` · ${item.trail}` : ''}
                    </span>
                  </span>
                </button>
                <div className='mt-2 flex justify-end gap-2'>
                  <button
                    type='button'
                    className='btn btn-ghost btn-sm'
                    onClick={() => setStatus(item, 'fila')}
                  >
                    Pausar
                  </button>
                  <button
                    type='button'
                    className='btn btn-sm btn-contrast'
                    onClick={() => setStatus(item, 'feito')}
                  >
                    Terminei
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {user && (
            <button
              type='button'
              className='btn btn-ghost btn-sm mt-2 w-full'
              onClick={() => setAdding((v) => !v)}
            >
              + Livro da estante
            </button>
          )}
          {adding && (
            <ul className='bg-base-200 mt-2 max-h-72 overflow-y-auto rounded-xl'>
              {notInItems.length === 0 && (
                <li className='p-3 text-sm'>Todos os livros já estão na fila.</li>
              )}
              {notInItems.map((b) => (
                <li key={b.hash}>
                  <button
                    type='button'
                    className='w-full p-3 text-left text-sm'
                    onClick={() => addBook(b)}
                  >
                    {b.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {queued.length > 0 && (
          <section>
            <h2 className='text-base-content/60 mb-2 text-sm font-semibold uppercase'>Depois</h2>
            <ul className='flex flex-col gap-1'>
              {queued.map((item) => (
                <li key={item.id} className='flex items-center gap-2 py-1'>
                  <span className='min-w-0 flex-1 truncate text-sm'>{item.title}</span>
                  <button type='button' className='btn btn-ghost btn-xs' onClick={() => drop(item)}>
                    Apagar
                  </button>
                  <button
                    type='button'
                    className='btn btn-xs eink-bordered'
                    onClick={() => setStatus(item, 'ativo')}
                  >
                    Estudar agora
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      {notice && (
        <div className='bg-base-content text-base-100 fixed inset-x-4 bottom-24 z-50 rounded-lg p-3 text-center text-sm'>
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
