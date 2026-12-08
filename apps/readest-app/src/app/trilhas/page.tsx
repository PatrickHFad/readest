'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import ReadProTabBar from '@/components/readpro/TabBar';
import { useStudy } from '@/components/readpro/useStudy';
import { LuBookOpen, LuCheck, LuPlay, LuPlus, LuRoute } from 'react-icons/lu';
import {
  ACCENT_BG,
  Chip,
  EmptyState,
  PageHeader,
  PageShell,
  Progress,
} from '@/components/readpro/ui';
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
    setOpenTrail(name);
    setDraft('');
  };

  const [openTrail, setOpenTrail] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const createNamed = (name: string) => {
    setExtra((e) => [...e, name]);
    setOpenTrail(name);
  };

  return (
    <div className='full-height bg-base-100 text-base-content flex flex-col'>
      <PageShell>
        <PageHeader
          eyebrow='ReadPro'
          title='Trilhas'
          subtitle='Organize seu conhecimento por objetivo.'
        />
        {!user && (
          <EmptyState
            Icon={LuRoute}
            title='Entre na sua conta'
            text='Suas trilhas ficam guardadas nela.'
          >
            <button
              type='button'
              className={`btn w-full border-0 ${ACCENT_BG}`}
              onClick={() => router.push('/auth?redirect=/trilhas')}
            >
              Entrar
            </button>
          </EmptyState>
        )}
        {notice && <p className='text-error mb-3 text-sm'>{notice}</p>}
        {loading && <p className='text-base-content/60 text-sm'>Carregando…</p>}

        {user && !loading && trails.length === 0 && (
          <EmptyState
            Icon={LuRoute}
            title='Nenhuma trilha ainda'
            text='Uma trilha é um pequeno curso seu: livros e vídeos em sequência, com progresso.'
          >
            <div className='flex flex-wrap justify-center gap-2'>
              {SUGGESTED.map((name) => (
                <Chip key={name} active={false} onClick={() => createNamed(name)}>
                  + {name}
                </Chip>
              ))}
            </div>
          </EmptyState>
        )}

        <ul className='flex flex-col gap-3'>
          {trails.map((trail) => {
            const inTrail = items.filter((i) => i.trail === trail);
            const done = inTrail.filter((i) => i.status === 'feito').length;
            const nBooks = inTrail.filter((i) => i.kind === 'book').length;
            const nVideos = inTrail.length - nBooks;
            const pct = inTrail.length ? Math.round((done / inTrail.length) * 100) : 0;
            const color = colorFor(trail);
            const expanded = openTrail === trail;
            return (
              <li key={trail} className='eink-bordered bg-base-200 overflow-hidden rounded-2xl'>
                <button
                  type='button'
                  className='flex w-full items-center gap-3 p-4 text-left'
                  onClick={() => setOpenTrail(expanded ? null : trail)}
                >
                  <span
                    className='flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white'
                    style={{ background: color }}
                  >
                    <LuRoute size={20} />
                  </span>
                  <span className='min-w-0 flex-1'>
                    <span className='block truncate font-semibold'>{trail}</span>
                    <span className='text-base-content/60 mb-1.5 block text-xs'>
                      {nBooks} {nBooks === 1 ? 'livro' : 'livros'} · {nVideos}{' '}
                      {nVideos === 1 ? 'vídeo' : 'vídeos'}
                    </span>
                    <Progress value={pct} />
                  </span>
                  <span className='text-base-content/70 w-10 text-right text-sm font-semibold'>
                    {pct}%
                  </span>
                </button>
                {expanded && (
                  <div className='border-base-300 border-t px-4 pb-4 pt-2'>
                    {inTrail.length === 0 && (
                      <p className='text-base-content/60 py-2 text-sm'>
                        Vazia. Adicione livros abaixo ou vídeos pela aba Vídeos.
                      </p>
                    )}
                    <ol className='flex flex-col'>
                      {inTrail.map((i, n) => (
                        <li key={i.id} className='flex items-center gap-3 py-2 text-sm'>
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${i.status === 'feito' ? ACCENT_BG : 'bg-base-300'}`}
                          >
                            {i.status === 'feito' ? <LuCheck size={14} /> : n + 1}
                          </span>
                          {i.kind === 'video' ? (
                            <LuPlay size={14} className='shrink-0 opacity-60' />
                          ) : (
                            <LuBookOpen size={14} className='shrink-0 opacity-60' />
                          )}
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
                    </ol>
                    {booksOutside.length > 0 && (
                      <select
                        className='select select-sm eink-bordered bg-base-100 mt-2 w-full'
                        value=''
                        onChange={(e) =>
                          e.target.value && void addBookToTrail(e.target.value, trail)
                        }
                      >
                        <option value=''>+ Livro da estante</option>
                        {booksOutside.map((b) => (
                          <option key={b.hash} value={b.hash}>
                            {b.title}
                          </option>
                        ))}
                      </select>
                    )}
                    {loose.length > 0 && (
                      <select
                        className='select select-sm eink-bordered bg-base-100 mt-2 w-full'
                        value=''
                        onChange={(e) => {
                          const it = loose.find((x) => x.id === e.target.value);
                          if (it) void move(it, trail);
                        }}
                      >
                        <option value=''>+ Da sua fila (livro ou vídeo)</option>
                        {loose.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.title}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {user && trails.length > 0 && !creating && (
          <button
            type='button'
            className='btn btn-ghost btn-sm mt-4 w-full'
            onClick={() => setCreating(true)}
          >
            <LuPlus size={16} /> Nova trilha
          </button>
        )}
        {user && creating && (
          <div className='mt-4 flex gap-2'>
            <input
              autoFocus
              className='input input-sm eink-bordered min-w-0 flex-1'
              placeholder='Nome da trilha'
              value={draft}
              maxLength={80}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  create();
                  setCreating(false);
                }
              }}
            />
            <button
              type='button'
              className={`btn btn-sm border-0 ${ACCENT_BG}`}
              disabled={!draft.trim()}
              onClick={() => {
                create();
                setCreating(false);
              }}
            >
              Criar
            </button>
          </div>
        )}
      </PageShell>
      <ReadProTabBar active='trilhas' />
    </div>
  );
}

const SUGGESTED = ['Vendas B2B', 'Gestão e liderança', 'Finanças', 'Foco e produtividade'];
const COLORS = ['#2F7A66', '#3B6EA5', '#A0603A', '#7A5AA6', '#B0823A', '#4F7F3A'];
const colorFor = (name: string) => {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
};
