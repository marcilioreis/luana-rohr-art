import { Link } from "react-router-dom";
import { useGetCollectionsQuery } from "../products/productsApi";
import { useGetHomeQuery } from "../admin/home/homeApi";
import ProductCard from "../products/ProductCard";
import { Mandala, MandalaFlower } from "@/components/brand/Mandala";
import { SpinningMandala } from "@/components/brand/SpinningMandala";
import { MandalaDivider } from "@/components/brand/MandalaDivider";
import { Reveal } from "@/components/common/Reveal";
import { CursorGlow } from "@/components/effects/CursorGlow";
import { useParallax } from "@/lib/useParallax";
import { Button } from "@/components/ui/button";
import Skeleton from "@/components/common/Skeleton";
import { cn } from "@/lib/utils";

export default function HomePage() {
  // Configuração da vitrine (admin → /api/home): textos/CTAs do hero, a obra do
  // hero (produto + imagem escolhida) e o grid de destaques. O backend já
  // resolve os fallbacks (produto em destaque/mais recente, 4 mais recentes).
  const { data: home, isLoading } = useGetHomeQuery();
  const { data: collections = [] } = useGetCollectionsQuery();
  const highlights = home?.highlights ?? [];
  const featured = home?.heroProduct ?? null;
  const heroCtas = home?.heroCtas ?? [];

  // Efeito 1 — parallax do hero (só desktop). A mandala decorativa é a "camada
  // de fundo"; a obra em destaque e os CTAs ficam fixos (1x). strength ~0.08
  // aproxima "0.3x do scroll", limitado a 40px.
  const heroParallax = useParallax<HTMLDivElement>({ strength: 0.08, max: 40 });

  return (
    <div>
      <CursorGlow />
      {/* Hero — artwork-forward */}
      <section className="relative overflow-hidden border-b bg-gradient-to-b from-accent/40 to-background">
        {/* Wrapper externo centraliza; o ref interno recebe o translate3d do
            parallax (sem brigar com o -translate-y-1/2 de centralização). */}
        <div className="pointer-events-none absolute md:top-1/2 md:h-[34rem] md:w-[30rem] md:-translate-y-1/2 -z-1">
          <div ref={heroParallax} className="h-full w-full">
            <img
              src="/sangrala.png"
              alt="Luana Rohr"
              className="h-full w-full object-cover"
              loading="lazy"
            />
          </div>
        </div>
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div className="text-center md:text-left">
            <h1 className="whitespace-pre-line text-4xl font-medium tracking-tight md:text-5xl">
              {home?.heroTitle ?? "Arte é expressão.\nÉ afeto. Manifesto!"}
            </h1>
            <p className="mx-auto mt-5 max-w-md text-muted-foreground md:mx-0">
              {home?.heroSubtitle ??
                "Criações que atravessam símbolos, sentimentos e posicionamentos, ganhando vida em diferentes formas e suportes."}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 md:justify-start">
              {heroCtas.map((cta, i) => (
                <Button
                  key={`${cta.href}-${i}`}
                  asChild
                  size="lg"
                  variant={cta.variant === "outline" ? "outline" : "default"}
                >
                  <Link to={cta.href}>{cta.label}</Link>
                </Button>
              ))}
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-sm">
            {featured ? (
              // A obra em destaque leva à PDP do produto ao clicar.
              <Link
                to={`/produto/${featured.slug}`}
                aria-label={`Ver ${featured.name}`}
                className="group block"
              >
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border bg-muted shadow-sm">
                  {featured.image ? (
                    <img
                      src={featured.image.url}
                      alt={featured.image.alt ?? featured.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Mandala className="h-40 w-40 text-primary/20" />
                    </div>
                  )}
                </div>
              </Link>
            ) : (
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border bg-muted shadow-sm">
                <div className="flex h-full items-center justify-center">
                  <Mandala className="h-40 w-40 text-primary/20" />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Coleções curatoriais */}
      <Reveal as="section" className="mx-auto max-w-6xl px-4 py-16">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-medium tracking-tight">Coleções</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {collections.map((c) => (
            <Link
              key={c.slug}
              to={`/loja?colecao=${c.slug}`}
              className="group relative overflow-hidden rounded-xl border bg-card p-6 transition-shadow hover:shadow-md"
            >
              {/* <MandalaStar
                className={cn(
                  "pointer-events-none absolute -right-8 -top-8 h-32 w-32 transition-transform duration-500 group-hover:rotate-45",
                  c.accent === "red" ? "text-brand-red/15" : "text-primary/15",
                )}
              /> */}
              <img
                src="/sangrala.png"
                alt="Luana Rohr"
                className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 object-cover opacity-30 scale-x-[-1]"
                loading="lazy"
              />
              <div className="relative">
                <h3 className="font-heading text-xl">{c.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {c.subtitle}
                </p>
                <span
                  className={cn(
                    "mt-4 inline-block text-sm font-medium",
                    c.accent === "red" ? "text-brand-red" : "text-primary",
                  )}
                >
                  Ver coleção →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </Reveal>

      {/* Destaques */}
      <Reveal as="section" className="mx-auto max-w-6xl px-4 pb-16">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-medium tracking-tight">Destaques</h2>
          <Link to="/loja" className="text-sm text-primary hover:underline">
            Ver tudo →
          </Link>
        </div>
        {isLoading ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="aspect-[3/4] w-full rounded-lg" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {highlights.map((p, i) => (
              // Reveal + stagger de 80ms por card
              <Reveal key={p.id} delay={i * 80} className="h-full">
                <ProductCard product={p} />
              </Reveal>
            ))}
          </div>
        )}
      </Reveal>

      {/* Efeito 6 — separador mandálico entre "Destaques" e o manifesto */}
      <MandalaDivider />

      {/* Faixa manifesto */}
      <section className="relative overflow-hidden bg-brand-red text-primary-foreground">
        {/* Efeito 2 — marca d'água girando ultra-lento (azul-claro, 10% herdado) */}
        <SpinningMandala className="pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 text-primary-foreground/10">
          <MandalaFlower strokeWidth={1.5} className="h-full w-full" />
        </SpinningMandala>
        <div className="mx-auto max-w-4xl px-4 py-16 text-center">
          <p className="font-heading text-2xl leading-snug md:text-3xl">
            “Do que me atravessa, faço arte.”
          </p>
        </div>
      </section>

      {/* A artista + Instagram */}
      <Reveal as="section" className="border-t bg-accent/20">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-16 md:grid-cols-2">
          <div className="text-center md:text-left">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
              a artista
            </p>
            <h2 className="mt-2 text-2xl font-medium tracking-tight">
              Luana Rohr
            </h2>
            <p className="mx-auto mt-3 max-w-md text-muted-foreground md:mx-0">
              Artista multimídia, natural de Arroio do Meio (RS), com trajetória
              artística independente desde 2017.
            </p>
            <Button asChild variant="outline" className="mt-5">
              <Link to="/sobre">Conhecer a artista</Link>
            </Button>
          </div>
          <div className="flex items-center justify-center">
            <a
              href="https://www.instagram.com/luanarohrart/"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col items-center gap-3 rounded-2xl border bg-card px-10 py-8 text-center transition-shadow hover:shadow-md"
            >
              <span className="font-heading text-lg">@luanarohrart</span>
              <span className="text-sm text-muted-foreground">
                Acompanhe o processo no Instagram
              </span>
            </a>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
