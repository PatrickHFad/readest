import { supabase } from "@/utils/supabase";

// ReadPro: a fila de estudo do leitor. Livros e vídeos ficam juntos numa fila
// curta; no máximo MAX_ACTIVE itens ficam "ativos" ao mesmo tempo (o banco
// também recusa o quarto). Tudo fica na conta de cada pessoa, nada no código.

export const MAX_ACTIVE = 3;

export type ItemKind = "book" | "video";
export type ItemStatus = "fila" | "ativo" | "feito";
export type ItemRating = "joia" | "nao";

export interface StudyItem {
  id: string;
  user_id: string;
  kind: ItemKind;
  book_hash: string | null;
  title: string;
  subtitle: string | null;
  url: string | null;
  provider: string | null;
  video_id: string | null;
  thumb: string | null;
  duration_sec: number | null;
  progress_sec: number;
  status: ItemStatus;
  trail: string | null;
  notes: string | null;
  rating?: ItemRating | null;
  created_at: string;
  updated_at: string;
  done_at: string | null;
}

export interface VideoRef {
  provider: "youtube" | "ted";
  id: string;
  url: string;
}

/** Reconhece links do YouTube (normal, curto, shorts, embed) e do TED. */
export const parseVideoUrl = (raw: string): VideoRef | null => {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (host === "youtu.be") {
    const id = u.pathname.slice(1).split("/")[0];
    return id
      ? {
          provider: "youtube",
          id,
          url: `https://www.youtube.com/watch?v=${id}`,
        }
      : null;
  }
  if (
    host === "youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    const v = u.searchParams.get("v");
    const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{6,})/);
    const id = v || m?.[1];
    return id
      ? {
          provider: "youtube",
          id,
          url: `https://www.youtube.com/watch?v=${id}`,
        }
      : null;
  }
  if (host === "ted.com" || host === "embed.ted.com") {
    const m = u.pathname.match(/\/talks\/([\w-]+)/);
    return m
      ? { provider: "ted", id: m[1]!, url: `https://www.ted.com/talks/${m[1]}` }
      : null;
  }
  return null;
};

export const videoEmbedUrl = (
  item: Pick<StudyItem, "provider" | "video_id" | "progress_sec">,
) => {
  if (item.provider === "youtube") {
    const start = Math.max(0, Math.floor(item.progress_sec || 0) - 3);
    return `https://www.youtube-nocookie.com/embed/${item.video_id}?enablejsapi=1&playsinline=1&rel=0&cc_load_policy=1&cc_lang_pref=pt&hl=pt&start=${start}`;
  }
  if (item.provider === "ted")
    return `https://embed.ted.com/talks/${item.video_id}`;
  return null;
};

export const formatMinutes = (sec: number | null | undefined) => {
  if (!sec) return null;
  const m = Math.round(sec / 60);
  return m < 60
    ? `${m} min`
    : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
};

const table = () => supabase.from("readpro_items");

export const listItems = async (): Promise<StudyItem[]> => {
  const { data, error } = await table()
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as StudyItem[];
};

export const countActive = (items: StudyItem[]) =>
  items.filter((i) => i.status === "ativo").length;

export const isQueueFull = (error: unknown) =>
  !!error &&
  typeof error === "object" &&
  String((error as { message?: string }).message).includes(
    "READPRO_FILA_CHEIA",
  );

export const addItem = async (
  item: Partial<StudyItem> & Pick<StudyItem, "kind" | "title">,
) => {
  const { data, error } = await table().insert(item).select().single();
  if (error) throw error;
  return data as StudyItem;
};

export const updateItem = async (id: string, patch: Partial<StudyItem>) => {
  const { data, error } = await table()
    .update(patch)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as StudyItem;
};

export const removeItem = async (id: string) => {
  const { error } = await table().delete().eq("id", id);
  if (error) throw error;
};

/** Põe um livro da estante na fila (ou devolve o que já está lá). */
export const ensureBookItem = async (
  items: StudyItem[],
  book: { hash: string; title: string; author?: string },
  status: ItemStatus = "fila",
) => {
  const found = items.find(
    (i) => i.kind === "book" && i.book_hash === book.hash,
  );
  if (found)
    return found.status === status ? found : updateItem(found.id, { status });
  return addItem({
    kind: "book",
    book_hash: book.hash,
    title: book.title,
    subtitle: book.author || null,
    status,
  });
};

export interface VideoMeta {
  title: string;
  author: string | null;
  thumb: string | null;
  duration_sec: number | null;
}

export const fetchVideoMeta = async (
  url: string,
): Promise<VideoMeta | null> => {
  try {
    const res = await fetch(
      `/api/readpro/oembed?url=${encodeURIComponent(url)}`,
    );
    if (!res.ok) return null;
    return (await res.json()) as VideoMeta;
  } catch {
    return null;
  }
};

/**
 * "Tenho X minutos": escolhe o que fazer agora entre os itens ativos.
 * Um vídeo ativo que cabe no tempo ganha; senão, o livro ativo mais recente
 * (ler X minutos dele); senão, qualquer item ativo; senão, o primeiro da fila.
 */
export const pickForMinutes = (
  items: StudyItem[],
  minutes: number,
): StudyItem | null => {
  const active = items.filter((i) => i.status === "ativo");
  const fits = active
    .filter((i) => i.kind === "video" && i.duration_sec)
    .map((i) => ({ i, left: (i.duration_sec ?? 0) - (i.progress_sec ?? 0) }))
    .filter((x) => x.left > 0 && x.left <= minutes * 60 * 1.15)
    .sort((a, b) => b.left - a.left);
  if (fits[0]) return fits[0].i;
  const book = active.find((i) => i.kind === "book");
  if (book) return book;
  if (active[0]) return active[0];
  return items.find((i) => i.status === "fila") ?? null;
};
