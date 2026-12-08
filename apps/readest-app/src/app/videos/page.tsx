'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import ReadProTabBar from '@/components/readpro/TabBar';
import SwapPanel from '@/components/readpro/SwapPanel';
import { useStudy } from '@/components/readpro/useStudy';
import {
  MAX_ACTIVE,
  addItem,
  countActive,
  fetchVideoMeta,
  formatMinutes,
  isQueueFull,
  parseVideoUrl,
  removeItem,
  updateItem,
  videoEmbedUrl,
  type StudyItem,
} from '@/utils/readpro';

const STATUS_LABEL: Record<StudyItem['status'], string> = {
  ativo: 'Na fila',
  fila: 'Depois',
  feito: 'Assistido',
};

/** Player com o vídeo salvo; no YouTube, guarda onde você parou. */
function Player({ item, onChange }: { item: StudyItem; onChange: (i: StudyItem) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [notes, setNotes] = useState(item.notes ?? '');
  const lastSaved = useRef(item.progress_sec);
  const nowRef = useRef(item.progress_sec);
  const embed = videoEmbedUrl(item);

  useEffect(() => {
    if (item.provider !== 'youtube') return;
    let current = item.progress_sec;
    const onMessage = (e: MessageEvent) => {
      if (!String(e.origin).includes('youtube')) return;
      try {
        const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        const t = data?.info?.currentTime;
        if (typeof t === 'number') {
          current = Math.floor(t);
          nowRef.current = current;
        }
      } catch {
        /* mensagem de outro tipo */
      }
    };
    const listen = () =>
      frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1 }), '*');
    window.addEventListener('message', onMessage);
    const hello = setInterval(listen, 2000);
    const save = setInterval(() => {
      if (Math.abs(current - lastSaved.current) >= 10) {
        lastSaved.current = current;
        void updateItem(item.id, { progress_sec: current })
          .then(onChange)
          .catch(() => {});
      }
    }, 15000);
    return () => {
      window.removeEventListener('message', onMessage);
      clearInterval(hello);
      clearInterval(save);
      if (current !== lastSaved.current)
        void updateItem(item.id, { progress_sec: current }).catch(() => {});
    };
  }, [item.id, item.provider, item.progress_sec, onChange]);

  return (
    <div className='mb-6'>
      {embed && (
        <div
          className='relative mb-3 w-full overflow-hidden rounded-xl bg-black'
          style={{ aspectRatio: '16 / 9' }}
        >
          <iframe
            ref={frame}
            src={embed}
            title={item.title}
            className='absolute inset-0 h-full w-full'
            allow='autoplay; encrypted-media; picture-in-picture; fullscreen'
            allowFullScreen
          />
        </div>
      )}
      <h2 className='font-semibold'>{item.title}</h2>
      <p className='text-base-content/60 mb-3 text-sm'>
        {[item.subtitle, formatMinutes(item.duration_sec)].filter(Boolean).join(' · ')}
      </p>
      <div className='mb-3 flex gap-2'>
        <a
          href={item.url ?? '#'}
          target='_blank'
          rel='noreferrer'
          className='btn btn-sm eink-bordered flex-1'
        >
          Abrir no {item.provider === 'ted' ? 'TED' : 'YouTube'}
        </a>
        <button
          type='button'
          className='btn btn-sm btn-contrast flex-1'
          onClick={() => void updateItem(item.id, { status: 'feito' }).then(onChange)}
        >
          Terminei
        </button>
      </div>
      {item.provider === 'youtube' && (
        <button
          type='button'
          className='btn btn-ghost btn-xs mb-1'
          onClick={() => {
            const t = nowRef.current;
            const stamp = `[${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}] `;
            setNotes((n) => `${n}${n && !n.endsWith('\n') ? '\n' : ''}${stamp}`);
          }}
        >
          + Anotar neste minuto
        </button>
      )}
      <textarea
        className='textarea eink-bordered w-full'
        rows={4}
        placeholder='Anotações: o que eu tiro disso?'
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() =>
          notes !== (item.notes ?? '') && void updateItem(item.id, { notes }).then(onChange)
        }
      />
    </div>
  );
}

function VideosInner() {
  const router = useRouter();
  const params = useSearchParams();
  const openId = params?.get('id');
  const { user, items, setItems, loading, error } = useStudy();
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [swapFor, setSwapFor] = useState<StudyItem | null>(null);
  const videos = items.filter((i) => i.kind === 'video');
  const open = videos.find((v) => v.id === openId);

  const replace = (i: StudyItem) => setItems((all) => all.map((x) => (x.id === i.id ? i : x)));

  const add = async () => {
    const ref = parseVideoUrl(link);
    if (!ref) return setNotice('Cole um link do YouTube ou do TED.');
    if (videos.some((v) => v.video_id === ref.id)) return setNotice('Esse vídeo já está aqui.');
    setBusy(true);
    const meta = await fetchVideoMeta(ref.url);
    try {
      const item = await addItem({
        kind: 'video',
        provider: ref.provider,
        video_id: ref.id,
        url: ref.url,
        title: meta?.title ?? 'Vídeo',
        subtitle: meta?.author ?? null,
        thumb:
          meta?.thumb ??
          (ref.provider === 'youtube' ? `https://i.ytimg.com/vi/${ref.id}/hqdefault.jpg` : null),
        duration_sec: meta?.duration_sec ?? null,
        status: countActive(items) < MAX_ACTIVE ? 'ativo' : 'fila',
      });
      setItems((all) => [item, ...all]);
      setLink('');
      setNotice(item.status === 'ativo' ? 'Entrou na sua fila.' : 'Fila cheia: ficou em "Depois".');
    } catch {
      setNotice('Não deu para salvar agora.');
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (item: StudyItem, status: StudyItem['status']) => {
    try {
      replace(await updateItem(item.id, { status }));
    } catch (e) {
      if (isQueueFull(e)) setSwapFor(item);
      else setNotice('Não deu para salvar agora.');
    }
  };

  return (
    <div className='full-height bg-base-100 text-base-content flex flex-col'>
      <main
        className='flex-1 overflow-y-auto px-4 pb-6'
        style={{ paddingTop: 'max(env(safe-area-inset-top), 16px)' }}
      >
        <h1 className='mb-4 text-2xl font-bold'>Vídeos</h1>
        {open && <Player key={open.id} item={open} onChange={replace} />}

        {user ? (
          <div className='mb-2 flex gap-2'>
            <input
              className='input eink-bordered min-w-0 flex-1'
              inputMode='url'
              placeholder='Cole o link do YouTube ou TED'
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void add()}
            />
            <button
              type='button'
              className='btn btn-contrast'
              disabled={busy || !link}
              onClick={() => void add()}
            >
              {busy ? '…' : 'Salvar'}
            </button>
          </div>
        ) : (
          <button
            type='button'
            className='btn btn-contrast w-full'
            onClick={() => router.push('/auth?redirect=/videos')}
          >
            Entrar na sua conta
          </button>
        )}
        {notice && <p className='text-base-content/70 mb-3 text-sm'>{notice}</p>}
        {loading && <p className='text-base-content/60 text-sm'>Carregando…</p>}
        {error && <p className='text-error text-sm'>{error}</p>}
        {!loading && user && videos.length === 0 && (
          <p className='text-base-content/60 text-sm'>
            No YouTube, toque em Compartilhar › Copiar link e cole aqui.
          </p>
        )}

        <ul className='mt-3 flex flex-col gap-3'>
          {videos.map((v) => (
            <li key={v.id} className='eink-bordered bg-base-200 rounded-xl p-3'>
              <button
                type='button'
                className='flex w-full items-center gap-3 text-left'
                onClick={() => {
                  router.push(`/videos?id=${v.id}`);
                  window.scrollTo({ top: 0 });
                }}
              >
                {v.thumb ? (
                  <img src={v.thumb} alt='' className='h-14 w-24 shrink-0 rounded object-cover' />
                ) : (
                  <span className='bg-base-300 h-14 w-24 shrink-0 rounded' />
                )}
                <span className='min-w-0 flex-1'>
                  <span className='line-clamp-2 block text-sm font-medium'>{v.title}</span>
                  <span className='text-base-content/60 block text-xs'>
                    {[STATUS_LABEL[v.status], formatMinutes(v.duration_sec), v.trail]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
              </button>
              <div className='mt-2 flex justify-end gap-2'>
                <button
                  type='button'
                  className='btn btn-ghost btn-xs'
                  onClick={() =>
                    void removeItem(v.id).then(() =>
                      setItems((all) => all.filter((x) => x.id !== v.id)),
                    )
                  }
                >
                  Apagar
                </button>
                {v.status !== 'ativo' && (
                  <button
                    type='button'
                    className='btn btn-xs eink-bordered'
                    onClick={() => setStatus(v, 'ativo')}
                  >
                    Estudar agora
                  </button>
                )}
                {v.status === 'ativo' && (
                  <button
                    type='button'
                    className='btn btn-xs eink-bordered'
                    onClick={() => setStatus(v, 'fila')}
                  >
                    Pausar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </main>
      {swapFor && (
        <SwapPanel
          incoming={swapFor}
          active={items.filter((i) => i.status === 'ativo')}
          onCancel={() => setSwapFor(null)}
          onDone={(changed) => {
            setSwapFor(null);
            setItems((all) => all.map((i) => changed.find((c) => c.id === i.id) ?? i));
          }}
        />
      )}
      <ReadProTabBar active='videos' />
    </div>
  );
}

export default function VideosPage() {
  return (
    <Suspense fallback={<div className='full-height bg-base-100' />}>
      <VideosInner />
    </Suspense>
  );
}
