'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import ReadProTabBar from '@/components/readpro/TabBar';
import { useStudy } from '@/components/readpro/useStudy';
import { ensureBookItem, updateItem, type StudyItem } from '@/utils/readpro';

// Trilha = um nome que agrupa livros e vídeos. Fica só na sua conta.
export default function TrilhasPage() {
  const router = useRouter();
  const { user, items, setItems, books, loading, reload } = useStudy();
  const [draft, setDraft] = useState('');
  const [extra, setExtra] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const trails = Array.from(
    new Set([...items.map((i) => i.trail).filter((t): t is string => !!t), ...extra]),
  ).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const loose = items.filter((i) => !i.trail && i.status !== 'feito');
  const booksOutside = books.filter((b) => !items.some((i) => i.book_hash === b.hash));

  const move = async (item: StudyItem, trail: string | null) => {
    try {
      const updated = await updateItem(item.id, { trail });
      setItems((all) => all.map((i) => (i.id === item.id ? updated : i)));
    } catch {
      setNotice('Não deu para salvar agora.');
    }
  };

  const addBookToTrail = async (hash: string, trail: string) => {
    const book = books.find((b) => b.hash === hash);
    if (!book) return;
    try {
      const item = await ensureBookItem(items, { hash, title: book.title, author: book.author });
      await updateItem(item.id, { trail });
      await reload();
    } catch {
      setNotice('Não deu para salvar agora.');
    }
  };

  const create = () => {
    const name = draft.trim().slice(0, 80);
    if (!name) return;
    setExtra((e) => [...e, name]);
    setDraft('');
  };

  return (
    <div className='full-height bg-base-100 text-base-content flex flex-col'>
      <main
        className='flex-1 overflow-y-auto px-4 pb-6'
        style={{ paddingTop: 'max(env(safe-area-inset-top), 16px)' }}
      >
        <h1 className='mb-4 text-2xl font-bold'>Trilhas</h1>
        {!user && (
          <button
            type='button'
            className='btn btn-contrast w-full'
            onClick={() => router.push('/auth?redirect=/trilhas')}
          >
            Entrar na sua conta
          </button>
        )}
        {user && (
          <div className='mb-4 flex gap-2'>
            <input
              className='input eink-bordered min-w-0 flex-1'
              placeholder='Nova trilha (ex.: Vendas B2B)'
              value={draft}
              maxLength={80}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && create()}
            />
            <button
              type='button'
              className='btn btn-contrast'
              onClick={create}
              disabled={!draft.trim()}
            >
              Criar
            </button>
          </div>
        )}
        {notice && <p className='text-error mb-3 text-sm'>{notice}</p>}
        {loading && <p className='text-base-content/60 text-sm'>Carregando…</p>}

        {trails.map((trail) => {
          const inTrail = items.filter((i) => i.trail === trail);
          const done = inTrail.filter((i) => i.status === 'feito').length;
          return (
            <section key={trail} className='eink-bordered bg-base-200 mb-4 rounded-xl p-3'>
              <div className='mb-2 flex items-baseline justify-between'>
                <h2 className='font-semibold'>{trail}</h2>
                <span className='text-base-content/60 text-xs'>
                  {done}/{inTrail.length} concluídos
                </span>
              </div>
              <progress
                className='progress mb-2 w-full'
                value={inTrail.length ? done : 0}
                max={Math.max(inTrail.length, 1)}
              />
              <ul className='flex flex-col gap-1'>
                {inTrail.map((i) => (
                  <li key={i.id} className='flex items-center gap-2 text-sm'>
                    <span className='w-5 shrink-0'>
                      {i.status === 'feito' ? '✓' : i.kind === 'video' ? '▶' : '📖'}
                    </span>
                    <span className='min-w-0 flex-1 truncate'>{i.title}</span>
                    <button
                      type='button'
                      className='btn btn-ghost btn-xs'
                      onClick={() => move(i, null)}
                    >
                      Tirar
                    </button>
                  </li>
                ))}
              </ul>
              {booksOutside.length > 0 && (
                <select
                  className='select select-sm eink-bordered mt-2 w-full'
                  value=''
                  onChange={(e) => e.target.value && void addBookToTrail(e.target.value, trail)}
                >
                  <option value=''>+ Livro da estante</option>
                  {booksOutside.map((b) => (
                    <option key={b.hash} value={b.hash}>
                      {b.title}
                    </option>
                  ))}
                </select>
              )}
            </section>
          );
        })}

        {loose.length > 0 && trails.length > 0 && (
          <section>
            <h2 className='text-base-content/60 mb-2 text-sm font-semibold uppercase'>
              Sem trilha
            </h2>
            <ul className='flex flex-col gap-2'>
              {loose.map((i) => (
                <li key={i.id} className='flex items-center gap-2 text-sm'>
                  <span className='min-w-0 flex-1 truncate'>{i.title}</span>
                  <select
                    className='select select-xs eink-bordered max-w-[45%]'
                    value=''
                    onChange={(e) => e.target.value && void move(i, e.target.value)}
                  >
                    <option value=''>Pôr em…</option>
                    {trails.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
          </section>
        )}
        {user && !loading && trails.length === 0 && (
          <p className='text-base-content/60 text-sm'>
            Crie a primeira trilha e coloque livros e vídeos nela.
          </p>
        )}
      </main>
      <ReadProTabBar active='trilhas' />
    </div>
  );
}
