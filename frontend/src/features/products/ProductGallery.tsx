import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GalleryImage {
  id: number | string;
  url: string;
  alt?: string | null;
}

interface Props {
  images: GalleryImage[];
  productName: string;
}

// Posição relativa (0–100%) do cursor dentro de um elemento — usada como
// transform-origin para o zoom seguir o ponto apontado.
function cursorOrigin(e: React.MouseEvent<HTMLElement>): { origin: string } {
  const r = e.currentTarget.getBoundingClientRect();
  const x = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100));
  const y = Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100));
  return { origin: `${x}% ${y}%` };
}

export default function ProductGallery({ images, productName }: Props) {
  const [active, setActive] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Zoom do hover na imagem principal (apenas em dispositivos com hover real).
  const [hoverZoom, setHoverZoom] = useState(false);
  const [mainOrigin, setMainOrigin] = useState("50% 50%");
  const canHover =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: hover)").matches;

  const count = images.length;
  const current = images[active];
  const go = (next: number) => {
    setActive((next + count) % count);
  };

  if (count === 0) {
    return (
      <div className="flex aspect-[3/4] w-full items-center justify-center rounded-lg bg-muted text-muted-foreground">
        Sem imagem
      </div>
    );
  }

  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row">
      {/* Miniaturas: linha no mobile, coluna à esquerda no desktop */}
      {count > 1 && (
        <div
          className="flex gap-2 overflow-x-auto sm:flex-col sm:overflow-visible"
          role="tablist"
          aria-label="Miniaturas da obra"
        >
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`Ver imagem ${i + 1} de ${count}`}
              onClick={() => setActive(i)}
              className={cn(
                "h-16 w-14 shrink-0 overflow-hidden rounded border-2 transition-colors",
                i === active
                  ? "border-primary"
                  : "border-transparent hover:border-muted-foreground/40",
              )}
            >
              <img
                src={img.url}
                alt=""
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      )}

      {/* Imagem principal */}
      <div className="min-w-0 flex-1">
        <button
          type="button"
          aria-label="Ampliar imagem"
          onClick={() => setLightboxOpen(true)}
          onMouseEnter={() => canHover && setHoverZoom(true)}
          onMouseLeave={() => setHoverZoom(false)}
          onMouseMove={(e) => {
            if (canHover) setMainOrigin(cursorOrigin(e).origin);
          }}
          className={cn(
            "group relative block aspect-[3/4] w-full overflow-hidden rounded-lg bg-muted",
            canHover ? "cursor-zoom-in" : "cursor-pointer",
          )}
        >
          <img
            src={current.url}
            alt={current.alt ?? productName}
            className="h-full w-full object-contain transition-transform duration-200 ease-out"
            style={{
              transformOrigin: mainOrigin,
              transform: hoverZoom ? "scale(2)" : "scale(1)",
            }}
          />
          <span className="pointer-events-none absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-background/80 px-2 py-1 text-xs text-muted-foreground opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
            <ZoomIn className="h-3.5 w-3.5" /> Ampliar
          </span>
        </button>
      </div>

      {lightboxOpen && (
        <Lightbox
          images={images}
          productName={productName}
          index={active}
          onIndexChange={setActive}
          onClose={() => setLightboxOpen(false)}
          onNavigate={go}
        />
      )}
    </div>
  );
}

export function Lightbox({
  images,
  productName,
  index,
  onIndexChange,
  onClose,
  onNavigate,
}: {
  images: GalleryImage[];
  productName: string;
  index: number;
  onIndexChange: (i: number) => void;
  onClose: () => void;
  onNavigate: (next: number) => void;
}) {
  const count = images.length;
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const closeRef = useRef<HTMLButtonElement>(null);

  // Reseta o zoom ao trocar de imagem (chamado nos handlers de navegação, não
  // num efeito — evita setState-em-efeito).
  const resetZoom = () => {
    setZoomed(false);
    setOrigin("50% 50%");
  };

  // Teclado (Esc / setas) + trava de rolagem do body enquanto aberto.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" && count > 1) {
        setZoomed(false);
        setOrigin("50% 50%");
        onNavigate(index + 1);
      } else if (e.key === "ArrowLeft" && count > 1) {
        setZoomed(false);
        setOrigin("50% 50%");
        onNavigate(index - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [index, count, onClose, onNavigate]);

  const current = images[index];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${productName} — imagem ${index + 1} de ${count}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
      onClick={onClose}
    >
      <button
        ref={closeRef}
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
      >
        <X className="h-5 w-5" />
      </button>

      {count > 1 && (
        <>
          <button
            type="button"
            aria-label="Imagem anterior"
            onClick={(e) => {
              e.stopPropagation();
              resetZoom();
              onNavigate(index - 1);
            }}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20 sm:left-4"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label="Próxima imagem"
            onClick={(e) => {
              e.stopPropagation();
              resetZoom();
              onNavigate(index + 1);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20 sm:right-4"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}

      {/* Imagem: clique amplia/reduz; com zoom, segue o cursor. */}
      <img
        src={current.url}
        alt={current.alt ?? productName}
        onClick={(e) => {
          e.stopPropagation();
          setZoomed((z) => !z);
          if (!zoomed) setOrigin(cursorOrigin(e).origin);
        }}
        onMouseMove={(e) => {
          if (zoomed) setOrigin(cursorOrigin(e).origin);
        }}
        style={{
          transformOrigin: origin,
          transform: zoomed ? "scale(2.2)" : "scale(1)",
        }}
        className={cn(
          "max-h-[90vh] max-w-[92vw] object-contain transition-transform duration-200 ease-out",
          zoomed ? "cursor-zoom-out" : "cursor-zoom-in",
        )}
      />

      {count > 1 && (
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              aria-label={`Ir para imagem ${i + 1}`}
              aria-current={i === index}
              onClick={(e) => {
                e.stopPropagation();
                resetZoom();
                onIndexChange(i);
              }}
              className={cn(
                "h-2 w-2 rounded-full transition-colors",
                i === index ? "bg-white" : "bg-white/40 hover:bg-white/70",
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
