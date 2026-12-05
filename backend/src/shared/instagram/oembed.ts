// src/shared/instagram/oembed.ts
// Resolve o embed de um post público do Instagram via Meta oEmbed API.
//
// Desde ~15/jun/2026 a Meta liberou ACESSO TOKENLESS às oEmbed APIs (sem App
// Review) para conteúdo público, com limite de ~1.000 req/endpoint/hora. Por
// isso:
//  - `INSTAGRAM_OEMBED_TOKEN` é OPCIONAL (só eleva a cota p/ ~5M/dia).
//  - o resultado (inclusive falhas) é cacheado no Redis — essencial p/ não
//    estourar o teto tokenless. Falha tem TTL curto p/ permitir nova tentativa.
//  - toda falha é silenciosa e retorna `{ html: null }`, caindo no card de
//    "ver no Instagram" no frontend.
import { cacheGet, cacheSet } from '../redis/cache.js';

export interface InstagramEmbed {
  html: string | null; // null = não resolvido (frontend usa fallback de link)
  authorName?: string | null;
  thumbnailUrl?: string | null;
}

const GRAPH_VERSION = process.env.INSTAGRAM_GRAPH_VERSION || 'v23.0';
const TOKEN = process.env.INSTAGRAM_OEMBED_TOKEN; // opcional
const TIMEOUT_MS = 2500;
const TTL_OK = 60 * 60 * 24; // 24h
const TTL_FAIL = 60 * 10; // 10min (re-tenta logo sem martelar o endpoint)

// Aceita apenas links de post/reel/tv público — o embed de perfil não é
// suportado no modo tokenless. Cobre a forma curta (instagram.com/p/<code>) e a
// com usuário no caminho (instagram.com/<usuario>/p/<code>).
const POST_RE =
  /^https?:\/\/(?:www\.)?instagram\.com\/(?:[A-Za-z0-9._]+\/)?(?:p|reel|reels|tv)\/[\w-]+/i;

export const isInstagramPostUrl = (url: string): boolean => POST_RE.test(url);

async function fetchOEmbed(url: string, hideCaption: boolean): Promise<InstagramEmbed> {
  const params = new URLSearchParams({
    url,
    omitscript: 'true',
    maxwidth: '540',
    hidecaption: hideCaption ? 'true' : 'false',
  });
  if (TOKEN) params.set('access_token', TOKEN);
  const endpoint = `https://graph.facebook.com/${GRAPH_VERSION}/instagram_oembed?${params.toString()}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(endpoint, { signal: controller.signal });
    if (!res.ok) {
      console.warn(`Instagram oEmbed ${res.status} para ${url}`);
      return { html: null };
    }
    const data = (await res.json()) as {
      html?: string;
      author_name?: string;
      thumbnail_url?: string;
    };
    return {
      html: data.html ?? null,
      authorName: data.author_name ?? null,
      thumbnailUrl: data.thumbnail_url ?? null,
    };
  } catch (err) {
    console.warn(`Instagram oEmbed falhou para ${url}:`, (err as Error).message);
    return { html: null };
  } finally {
    clearTimeout(timer);
  }
}

// Cache-aside com TTL dependente do resultado (sucesso 24h / falha 10min).
// `hideCaption` entra na chave: o HTML muda conforme a legenda é omitida ou não.
export async function resolveInstagramEmbed(
  url: string,
  hideCaption = true
): Promise<InstagramEmbed> {
  if (!isInstagramPostUrl(url)) return { html: null };
  const key = `ig:oembed:${GRAPH_VERSION}:${hideCaption ? 'nc' : 'c'}:${url}`;
  const hit = await cacheGet<InstagramEmbed>(key);
  if (hit !== null) return hit;
  const fresh = await fetchOEmbed(url, hideCaption);
  await cacheSet(key, fresh, fresh.html != null ? TTL_OK : TTL_FAIL);
  return fresh;
}
