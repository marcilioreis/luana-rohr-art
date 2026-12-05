import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Reveal } from "@/components/common/Reveal";
import { Lightbox, type GalleryImage } from "./ProductGallery";
import type { GalleryItem } from "./products.types";

interface Props {
  items?: GalleryItem[];
  title?: string | null;
  productName: string;
}

// Tipagem mínima do global injetado pelo embed.js do Instagram.
declare global {
  interface Window {
    instgrm?: { Embeds: { process: () => void } };
  }
}

// Carrega o embed.js do Instagram uma única vez (só quando há embed para exibir).
// É JS de terceiros (tracking) — por isso não vem no bundle nem no index.html.
let instagramScriptPromise: Promise<void> | null = null;
function loadInstagramEmbedScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.instgrm) return Promise.resolve();
  if (instagramScriptPromise) return instagramScriptPromise;
  instagramScriptPromise = new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://www.instagram.com/embed.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => resolve(); // falha silenciosa: o blockquote ainda linka o post
    document.body.appendChild(s);
  });
  return instagramScriptPromise;
}

// Galeria de conteúdo da PDP: faixa full-width entre as infos do produto e os
// relacionados. Só renderiza quando há itens (padrão "seção silenciosa" do
// RelatedProducts). Layout em colunas (masonry) para acomodar alturas mistas
// de fotos e embeds do Instagram.
export default function ProductContentGallery({
  items,
  title,
  productName,
}: Props) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const all = items ?? [];
  if (all.length === 0) return null;

  // O lightbox opera só sobre as imagens; mapeia cada imagem ao seu índice nele.
  const imageItems = all.filter((it) => it.type === "image");
  const galleryImages: GalleryImage[] = imageItems.map((it) => ({
    id: it.id,
    url: it.url,
    alt: it.alt,
  }));
  const lightboxIndexById = new Map(imageItems.map((it, idx) => [it.id, idx]));

  // onNavigate do Lightbox passa índice absoluto (pode estourar) — normaliza.
  const go = (next: number) =>
    setLightboxIndex(
      ((next % galleryImages.length) + galleryImages.length) %
        galleryImages.length,
    );

  return (
    <Reveal as="section" className="mx-auto mt-14 border-t pt-10">
      <h2 className="font-heading text-xl">{title?.trim() || "Galeria"}</h2>

      <div
        className="mt-6 gap-4 [column-fill:_balance] sm:columns-2 lg:columns-3 [&>*]:mb-4 [&>*]:break-inside-avoid"
        data-testid="content-gallery-grid"
      >
        {all.map((it, i) =>
          it.type === "image" ? (
            <figure key={it.id}>
              <button
                type="button"
                aria-label={it.alt ?? `Ampliar imagem ${i + 1}`}
                onClick={() =>
                  setLightboxIndex(lightboxIndexById.get(it.id) ?? 0)
                }
                className="group block w-full overflow-hidden rounded-lg bg-muted"
              >
                <img
                  src={it.url}
                  alt={it.alt ?? ""}
                  loading="lazy"
                  className="w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                />
              </button>
              {it.caption && (
                <figcaption className="mt-2 text-xs text-muted-foreground">
                  {it.caption}
                </figcaption>
              )}
            </figure>
          ) : (
            <InstagramItem key={it.id} item={it} />
          ),
        )}
      </div>

      {lightboxIndex !== null && galleryImages.length > 0 && (
        <Lightbox
          images={galleryImages}
          productName={productName}
          index={lightboxIndex}
          onIndexChange={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={go}
        />
      )}
    </Reveal>
  );
}

// Item do Instagram. Dois modos:
//  - 'thumbnail': só a imagem de capa (oEmbed thumbnail_url), linkando ao post —
//    respeita o tema, sem JS de terceiros.
//  - 'embed' (default): oEmbed interativo em card branco (exceção de tema, como
//    o QR do PIX), processado pelo embed.js.
// Em qualquer modo, se o recurso não resolve, cai no card de link "ver no
// Instagram".
function InstagramItem({ item }: { item: GalleryItem }) {
  const ref = useRef<HTMLDivElement>(null);
  const isThumbnail = item.displayMode === "thumbnail";

  useEffect(() => {
    if (isThumbnail || !item.embedHtml || !ref.current) return;
    let cancelled = false;
    loadInstagramEmbedScript().then(() => {
      if (!cancelled) window.instgrm?.Embeds.process();
    });
    return () => {
      cancelled = true;
    };
  }, [isThumbnail, item.embedHtml]);

  const caption = item.caption ? (
    <figcaption className="mt-2 text-xs text-muted-foreground">
      {item.caption}
    </figcaption>
  ) : null;

  const fallbackLink = (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 rounded-lg border bg-card p-4 text-sm transition-colors hover:bg-accent"
    >
      <ExternalLink className="h-5 w-5 shrink-0 text-muted-foreground" />
      <span className="min-w-0">
        <span className="block font-medium">Ver no Instagram</span>
        {item.caption && (
          <span className="block truncate text-xs text-muted-foreground">
            {item.caption}
          </span>
        )}
      </span>
    </a>
  );

  if (isThumbnail) {
    if (!item.thumbnailUrl) return fallbackLink;
    return (
      <figure>
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Abrir publicação no Instagram"
          className="group block overflow-hidden rounded-lg bg-muted"
        >
          <img
            src={item.thumbnailUrl}
            alt={item.caption ?? "Publicação no Instagram"}
            loading="lazy"
            className="w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
          />
        </a>
        {caption}
      </figure>
    );
  }

  if (!item.embedHtml) return fallbackLink;

  return (
    <figure>
      <div
        ref={ref}
        className="overflow-hidden rounded-lg bg-white"
        dangerouslySetInnerHTML={{ __html: item.embedHtml }}
      />
      {caption}
    </figure>
  );
}
