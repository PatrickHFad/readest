"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ReadProTabBar from "@/components/readpro/TabBar";
import SwapPanel from "@/components/readpro/SwapPanel";
import { useStudy } from "@/components/readpro/useStudy";
import {
  LuCheck,
  LuPlay,
  LuPlus,
  LuThumbsDown,
  LuThumbsUp,
  LuTrash2,
} from "react-icons/lu";
import {
  ACCENT,
  ACCENT_BG,
  Card,
  Chip,
  EmptyState,
  PageHeader,
  PageShell,
  SectionTitle,
} from "@/components/readpro/ui";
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
} from "@/utils/readpro";
import { youtubeQueueIds, youtubeSync } from "@/utils/readproYoutube";

const SUGGESTIONS = [
  {
    title: "Como grandes líderes inspiram ação",
    by: "Simon Sinek · TED · 18 min",
    url: "https://www.ted.com/talks/simon_sinek_how_great_leaders_inspire_action",
  },
  {
    title: "Por dentro da mente de um procrastinador",
    by: "Tim Urban · TED · 14 min",
    url: "https://www.ted.com/talks/tim_urban_inside_the_mind_of_a_master_procrastinator",
  },
  {
    title: "O quebra-cabeça da motivação",
    by: "Dan Pink · TED · 18 min",
    url: "https://www.ted.com/talks/dan_pink_the_puzzle_of_motivation",
  },
];

type Filter = "todos" | "joia" | StudyItem["status"];

const STATUS_LABEL: Record<StudyItem["status"], string> = {
  ativo: "Na fila",
  fila: "Depois",
  feito: "Assistido",
};

/** Player com o vídeo salvo; no YouTube, guarda onde você parou. */
function Player({
  item,
  onChange,
  onQueue,
  onFinish,
  onSkip,
  featured,
}: {
  item: StudyItem;
  onChange: (i: StudyItem) => void;
  onQueue: (i: StudyItem, s: StudyItem["status"]) => void;
  onFinish: (i: StudyItem) => void;
  onSkip: (i: StudyItem) => void;
  featured?: boolean;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [notes, setNotes] = useState(item.notes ?? "");
  const lastSaved = useRef(item.progress_sec);
  const nowRef = useRef(item.progress_sec);
  const embed = videoEmbedUrl(item);

  useEffect(() => {
    if (item.provider !== "youtube") return;
    let current = item.progress_sec;
    const onMessage = (e: MessageEvent) => {
      if (!String(e.origin).includes("youtube")) return;
      try {
        const data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        const t = data?.info?.currentTime;
        if (typeof t === "number") {
          current = Math.floor(t);
          nowRef.current = current;
        }
      } catch {
        /* mensagem de outro tipo */
      }
    };
    const listen = () =>
      frame.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: 1 }),
        "*",
      );
    window.addEventListener("message", onMessage);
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
      window.removeEventListener("message", onMessage);
      clearInterval(hello);
      clearInterval(save);
      if (current !== lastSaved.current)
        void updateItem(item.id, { progress_sec: current }).catch(() => {});
    };
  }, [item.id, item.provider, item.progress_sec, onChange]);

  return (
    <div className="mb-6">
      {featured && (
        <p className={`mb-2 text-xs font-semibold uppercase ${ACCENT}`}>
          Próximo da fila
        </p>
      )}
      {embed && (
        <div
          className="relative mb-3 w-full overflow-hidden rounded-xl bg-black"
          style={{ aspectRatio: "16 / 9" }}
        >
          <iframe
            ref={frame}
            src={embed}
            title={item.title}
            className="absolute inset-0 h-full w-full"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
      )}
      <h2 className="font-semibold">{item.title}</h2>
      <p className="text-base-content/60 mb-3 text-sm">
        {[item.subtitle, formatMinutes(item.duration_sec)]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div className="mb-3 flex gap-2">
        <a
          href={item.url ?? "#"}
          target="_blank"
          rel="noreferrer"
          className="btn btn-sm eink-bordered flex-1"
        >
          Abrir no {item.provider === "ted" ? "TED" : "YouTube"}
        </a>
        <button
          type="button"
          className={`btn btn-sm flex-1 border-0 ${ACCENT_BG}`}
          onClick={() => onFinish(item)}
        >
          {item.status === "feito" ? "Próximo" : "Terminei · próximo"}
        </button>
      </div>
      {item.status !== "feito" && (
        <button
          type="button"
          className="btn btn-ghost btn-xs mb-1"
          onClick={() => onSkip(item)}
        >
          Pular (continua na fila)
        </button>
      )}
      {item.status !== "feito" && (
        <button
          type="button"
          className={`btn btn-ghost btn-xs mb-1 ${item.status === "ativo" ? "" : ACCENT}`}
          onClick={() =>
            onQueue(item, item.status === "ativo" ? "fila" : "ativo")
          }
        >
          {item.status === "ativo"
            ? "Pausar (tirar da fila de hoje)"
            : "Estudar agora"}
        </button>
      )}
      {item.provider === "youtube" && (
        <button
          type="button"
          className="btn btn-ghost btn-xs mb-1"
          onClick={() => {
            const t = nowRef.current;
            const stamp = `[${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}] `;
            setNotes(
              (n) => `${n}${n && !n.endsWith("\n") ? "\n" : ""}${stamp}`,
            );
          }}
        >
          + Anotar neste minuto
        </button>
      )}
      <textarea
        className="textarea eink-bordered w-full"
        rows={4}
        placeholder="Anotações: o que eu tiro disso?"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() =>
          notes !== (item.notes ?? "") &&
          void updateItem(item.id, { notes }).then(onChange)
        }
      />
    </div>
  );
}

function VideosInner() {
  const router = useRouter();
  const params = useSearchParams();
  const openId = params?.get("id");
  const { user, items, setItems, loading, error } = useStudy();
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [swapFor, setSwapFor] = useState<StudyItem | null>(null);
  const [filter, setFilter] = useState<Filter>("todos");
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [ytOn, setYtOn] = useState<boolean | null>(null);
  const videos = items.filter((i) => i.kind === "video");
  const ytResult = params?.get("yt");

  // Playlist "ReadPro" no YouTube: vê se está ligada; ao voltar do Google,
  // manda para lá os vídeos que já estavam na fila.
  useEffect(() => {
    if (!user) return;
    // Sem a chave do Google no servidor, nem mostra o botão de ligar.
    void youtubeSync("status").then((r) =>
      setYtOn(r?.connected ? true : r?.available ? false : null),
    );
  }, [user]);
  const ytSynced = useRef(false);
  useEffect(() => {
    if (!ytResult || loading || ytSynced.current) return;
    ytSynced.current = true;
    if (ytResult !== "ok")
      return setNotice("O YouTube não foi ligado. Tente de novo quando quiser.");
    setNotice("YouTube ligado. Mandando a fila para a playlist ReadPro…");
    void youtubeSync("add", youtubeQueueIds(items)).then((r) =>
      setNotice(
        r?.connected
          ? "Pronto: a fila está na playlist ReadPro do YouTube."
          : "Não deu para mandar a fila ao YouTube agora.",
      ),
    );
  }, [ytResult, loading, items]);
  const ytSend = (
    action: "add" | "remove",
    item: Pick<StudyItem, "provider" | "video_id">,
  ) => {
    if (ytOn && item.provider === "youtube" && item.video_id)
      void youtubeSync(action, [item.video_id]);
  };
  const connectYoutube = async () => {
    const r = await youtubeSync("connect");
    if (r?.url) window.location.href = r.url;
    else setNotice("Não deu para abrir o YouTube agora.");
  };
  // Próximo a assistir: primeiro o que já está na fila, depois o primeiro de
  // "Depois", na ordem da lista; "não gostei" fica de fora.
  const nextUp = (skip?: string) => {
    const pool = videos.filter((v) => v.id !== skip && v.rating !== "nao");
    return (
      pool.find((v) => v.status === "ativo") ??
      pool.find((v) => v.status === "fila")
    );
  };
  const featured = openId ? undefined : nextUp();
  const open = videos.find((v) => v.id === openId) ?? featured;

  const replace = (i: StudyItem) =>
    setItems((all) => all.map((x) => (x.id === i.id ? i : x)));

  const add = async (raw = link) => {
    const ref = parseVideoUrl(raw);
    if (!ref) return setNotice("Cole um link do YouTube ou do TED.");
    if (videos.some((v) => v.video_id === ref.id))
      return setNotice("Esse vídeo já está aqui.");
    setBusy(true);
    const meta = await fetchVideoMeta(ref.url);
    try {
      const item = await addItem({
        kind: "video",
        provider: ref.provider,
        video_id: ref.id,
        url: ref.url,
        title: meta?.title ?? "Vídeo",
        subtitle: meta?.author ?? null,
        thumb:
          meta?.thumb ??
          (ref.provider === "youtube"
            ? `https://i.ytimg.com/vi/${ref.id}/hqdefault.jpg`
            : null),
        duration_sec: meta?.duration_sec ?? null,
        status: countActive(items) < MAX_ACTIVE ? "ativo" : "fila",
      });
      setItems((all) => [item, ...all]);
      ytSend("add", item);
      setLink("");
      setNotice(
        item.status === "ativo"
          ? "Entrou na sua fila."
          : 'Fila cheia: ficou em "Depois".',
      );
    } catch {
      setNotice("Não deu para salvar agora.");
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (item: StudyItem, status: StudyItem["status"]) => {
    try {
      replace(await updateItem(item.id, { status }));
    } catch (e) {
      if (isQueueFull(e)) setSwapFor(item);
      else setNotice("Não deu para salvar agora.");
    }
  };

  const rate = async (item: StudyItem, rating: "joia" | "nao") => {
    try {
      replace(
        await updateItem(item.id, {
          rating: item.rating === rating ? null : rating,
        }),
      );
    } catch {
      setNotice("Não deu para salvar agora.");
    }
  };

  // Ao abrir um vídeo de "Depois", ele entra na fila se houver lugar.
  useEffect(() => {
    if (!open || open.status !== "fila" || countActive(items) >= MAX_ACTIVE)
      return;
    void updateItem(open.id, { status: "ativo" })
      .then(replace)
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open?.id]);

  /** Marca como assistido, sobe o próximo para a fila e, se pedido, abre ele. */
  const finish = async (item: StudyItem, go: boolean, done = true) => {
    try {
      if (done && item.status !== "feito") {
        replace(await updateItem(item.id, { status: "feito" }));
        ytSend("remove", item);
      }
      let next = nextUp(item.id);
      const roomLeft =
        countActive(items) - (done && item.status === "ativo" ? 1 : 0) <
        MAX_ACTIVE;
      if (next?.status === "fila" && roomLeft) {
        next = await updateItem(next.id, { status: "ativo" });
        replace(next);
      }
      if (!go) return;
      router.push(next ? `/videos?id=${next.id}` : "/videos");
      window.scrollTo({ top: 0 });
      setNotice(next ? `Próximo: ${next.title}` : "Fila zerada.");
    } catch {
      setNotice("Não deu para salvar agora.");
    }
  };

  const watched = (item: StudyItem) => {
    if (item.status !== "feito") return finish(item, item.id === open?.id);
    ytSend("add", item);
    return setStatus(item, "fila");
  };

  const del = async (item: StudyItem) => {
    if (confirmDel !== item.id) {
      setConfirmDel(item.id);
      setTimeout(() => setConfirmDel((c) => (c === item.id ? null : c)), 4000);
      return;
    }
    setConfirmDel(null);
    try {
      await removeItem(item.id);
      setItems((all) => all.filter((x) => x.id !== item.id));
      ytSend("remove", item);
    } catch {
      setNotice("Não deu para apagar agora.");
    }
  };

  const shown = (
    filter === "todos"
      ? videos
      : filter === "joia"
        ? videos.filter((v) => v.rating === "joia")
        : videos.filter((v) => v.status === filter)
  )
    .slice()
    .sort((a, b) => Number(a.rating === "nao") - Number(b.rating === "nao"));
  const FILTERS: { key: Filter; label: string }[] = [
    { key: "todos", label: "Todos" },
    { key: "ativo", label: "Na fila" },
    { key: "fila", label: "Depois" },
    { key: "feito", label: "Assistidos" },
    { key: "joia", label: "Joia" },
  ];

  return (
    <div className="full-height bg-base-100 text-base-content flex flex-col">
      <PageShell>
        <PageHeader
          eyebrow="ReadPro"
          title="Vídeos"
          subtitle="Sua biblioteca de aprendizado em vídeo."
        />
        {open && (
          <Player
            key={open.id}
            item={open}
            onChange={replace}
            onQueue={setStatus}
            onFinish={(i) => void finish(i, true)}
            onSkip={(i) => void finish(i, true, false)}
            featured={open === featured}
          />
        )}

        {user ? (
          <Card className="mb-5">
            <p className="mb-2 text-sm font-semibold">Adicionar vídeo</p>
            <div className="flex gap-2">
              <input
                className="input input-sm eink-bordered bg-base-100 min-w-0 flex-1"
                inputMode="url"
                placeholder="Cole o link do YouTube ou TED"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void add()}
              />
              <button
                type="button"
                className={`btn btn-sm border-0 ${ACCENT_BG}`}
                disabled={busy || !link}
                onClick={() => void add()}
              >
                {busy ? "…" : <LuPlus size={16} />}
              </button>
            </div>
            {notice && (
              <p className="text-base-content/70 mt-2 text-xs">{notice}</p>
            )}
            {ytOn === false && (
              <button
                type="button"
                className="text-base-content/70 mt-2 text-xs underline"
                onClick={() => void connectYoutube()}
              >
                Baixar no YouTube Premium: ligar a playlist ReadPro
              </button>
            )}
            {ytOn && (
              <p className="text-base-content/60 mt-2 text-xs">
                Os vídeos do YouTube também vão para a sua playlist ReadPro.
              </p>
            )}
          </Card>
        ) : (
          <EmptyState
            Icon={LuPlay}
            title="Entre na sua conta"
            text="Seus vídeos ficam guardados nela."
          >
            <button
              type="button"
              className={`btn w-full border-0 ${ACCENT_BG}`}
              onClick={() => router.push("/auth?redirect=/videos")}
            >
              Entrar
            </button>
          </EmptyState>
        )}

        {loading && <p className="text-base-content/60 text-sm">Carregando…</p>}
        {error && <p className="text-error text-sm">{error}</p>}

        {!loading && user && videos.length === 0 && (
          <EmptyState
            Icon={LuPlay}
            title="Sua videoteca está vazia"
            text="No YouTube, toque em Compartilhar › Copiar link e cole acima. Ou comece por uma destas palestras:"
          >
            <ul className="flex flex-col gap-2 text-left">
              {SUGGESTIONS.map((sug) => (
                <li key={sug.url}>
                  <button
                    type="button"
                    disabled={busy}
                    className="eink-bordered bg-base-100 flex w-full items-center gap-3 rounded-xl p-3 text-sm"
                    onClick={() => void add(sug.url)}
                  >
                    <LuPlus size={16} className={ACCENT} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{sug.title}</span>
                      <span className="text-base-content/60 block text-xs">
                        {sug.by}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </EmptyState>
        )}

        {videos.length > 0 && (
          <>
            <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5">
              {FILTERS.map((f) => (
                <Chip
                  key={f.key}
                  active={filter === f.key}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                </Chip>
              ))}
            </div>
            <SectionTitle right={`${shown.length}`}>
              Minha videoteca
            </SectionTitle>
          </>
        )}

        <ul className="flex flex-col gap-4">
          {shown.map((v) => {
            const pct = v.duration_sec
              ? Math.round((v.progress_sec / v.duration_sec) * 100)
              : 0;
            return (
              <li
                key={v.id}
                className={`eink-bordered bg-base-200 overflow-hidden rounded-2xl ${v.rating === "nao" ? "opacity-50" : ""}`}
              >
                <button
                  type="button"
                  className="block w-full text-left"
                  onClick={() => {
                    router.push(`/videos?id=${v.id}`);
                    window.scrollTo({ top: 0 });
                  }}
                >
                  <div
                    className="bg-base-300 relative w-full"
                    style={{ aspectRatio: "16 / 9" }}
                  >
                    {v.thumb && (
                      <img
                        src={v.thumb}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    )}
                    {v.duration_sec && (
                      <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-xs text-white">
                        {formatMinutes(v.duration_sec)}
                      </span>
                    )}
                    {pct > 0 && (
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-black/30">
                        <div
                          className="h-full bg-[#2F7A66]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>
                  <div className="px-3 pt-3">
                    <p className="line-clamp-2 font-medium leading-snug">
                      {v.title}
                    </p>
                    <p className="text-base-content/60 truncate text-xs">
                      {[v.subtitle, STATUS_LABEL[v.status], v.trail]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </button>
                <div className="grid grid-cols-4 gap-1 px-2 pb-2 pt-1">
                  {(
                    [
                      {
                        on: v.status === "feito",
                        Icon: LuCheck,
                        label: "Assistido",
                        act: () => void watched(v),
                      },
                      {
                        on: v.rating === "joia",
                        Icon: LuThumbsUp,
                        label: "Joia",
                        act: () => void rate(v, "joia"),
                      },
                      {
                        on: v.rating === "nao",
                        Icon: LuThumbsDown,
                        label: "Não gostei",
                        act: () => void rate(v, "nao"),
                      },
                      {
                        on: confirmDel === v.id,
                        Icon: LuTrash2,
                        label: confirmDel === v.id ? "Confirmar?" : "Apagar",
                        act: () => void del(v),
                      },
                    ] as const
                  ).map(({ on, Icon, label, act }) => (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={on}
                      className={`btn btn-ghost btn-sm h-auto min-h-0 flex-col gap-0.5 px-1 py-1.5 text-[11px] font-normal ${
                        on
                          ? label === "Confirmar?"
                            ? "text-error"
                            : ACCENT
                          : "text-base-content/60"
                      }`}
                      onClick={act}
                    >
                      <Icon size={18} />
                      {label}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </PageShell>
      {swapFor && (
        <SwapPanel
          incoming={swapFor}
          active={items.filter((i) => i.status === "ativo")}
          onCancel={() => setSwapFor(null)}
          onDone={(changed) => {
            setSwapFor(null);
            setItems((all) =>
              all.map((i) => changed.find((c) => c.id === i.id) ?? i),
            );
          }}
        />
      )}
      <ReadProTabBar active="videos" />
    </div>
  );
}

export default function VideosPage() {
  return (
    <Suspense fallback={<div className="full-height bg-base-100" />}>
      <VideosInner />
    </Suspense>
  );
}
