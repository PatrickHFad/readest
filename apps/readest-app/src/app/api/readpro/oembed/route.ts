import { NextResponse } from 'next/server';

// ReadPro: título, canal, miniatura e duração de um vídeo do YouTube ou do TED,
// buscados no servidor (os navegadores bloqueiam essas consultas direto do app).

const ALLOWED = /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|ted\.com)\//i;

const fetchText = async (url: string) => {
  const res = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 ReadPro', 'accept-language': 'pt-BR,pt;q=0.9' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.text();
};

const youtubeDuration = async (url: string) => {
  try {
    const html = await fetchText(url);
    const m =
      html.match(/"lengthSeconds":"(\d+)"/) ||
      html.match(/itemprop="duration" content="PT(?:(\d+)H)?(\d+)M(\d+)S"/);
    if (!m) return null;
    if (m.length === 2) return Number(m[1]);
    return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  } catch {
    return null;
  }
};

const tedDuration = async (url: string) => {
  try {
    const html = await fetchText(url);
    const m =
      html.match(/"duration":\s*(\d+)/) || html.match(/"duration":"PT(?:(\d+)H)?(\d+)M(\d+)S"/);
    if (!m) return null;
    if (m.length === 2) return Number(m[1]);
    return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  } catch {
    return null;
  }
};

export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get('url') ?? '';
  if (!ALLOWED.test(url))
    return NextResponse.json({ error: 'Link não suportado' }, { status: 400 });
  const isTed = /ted\.com/i.test(url);
  const endpoint = isTed
    ? `https://www.ted.com/services/v1/oembed.json?url=${encodeURIComponent(url)}`
    : `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`;
  try {
    const [meta, duration] = await Promise.all([
      fetchText(endpoint).then((t) => JSON.parse(t) as Record<string, unknown>),
      isTed ? tedDuration(url) : youtubeDuration(url),
    ]);
    return NextResponse.json(
      {
        title: String(meta['title'] ?? 'Vídeo'),
        author: meta['author_name'] ? String(meta['author_name']) : null,
        thumb: meta['thumbnail_url'] ? String(meta['thumbnail_url']) : null,
        duration_sec: duration,
      },
      { headers: { 'cache-control': 'public, max-age=86400' } },
    );
  } catch {
    return NextResponse.json({ error: 'Vídeo não encontrado' }, { status: 404 });
  }
}
