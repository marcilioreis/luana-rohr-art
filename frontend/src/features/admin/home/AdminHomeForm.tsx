import { useState } from "react";
import { toast } from "sonner";
import { useUpdateHomeSettingsMutation } from "./homeApi";
import type { HeroCta, HomeSettings } from "./home.types";
import {
  useGetAdminProductsQuery,
  useGetAdminProductQuery,
} from "@/features/products/productsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";

interface AdminHomeFormProps {
  settings: HomeSettings;
}

const emptyCta: HeroCta = { label: "", href: "", variant: "default" };

export default function AdminHomeForm({ settings }: AdminHomeFormProps) {
  const [updateHome, { isLoading: isSaving }] = useUpdateHomeSettingsMutation();
  const { data: products = [] } = useGetAdminProductsQuery();

  const [heroTitle, setHeroTitle] = useState(() => settings.heroTitle ?? "");
  const [heroSubtitle, setHeroSubtitle] = useState(
    () => settings.heroSubtitle ?? "",
  );
  const [heroCtas, setHeroCtas] = useState<HeroCta[]>(
    () => settings.heroCtas ?? [],
  );
  const [heroProductId, setHeroProductId] = useState<number | null>(
    () => settings.heroProductId ?? null,
  );
  const [heroImageId, setHeroImageId] = useState<number | null>(
    () => settings.heroImageId ?? null,
  );
  const [highlightIds, setHighlightIds] = useState<number[]>(
    () => settings.highlightProductIds ?? [],
  );

  // Imagens do produto escolhido para o hero (para o seletor de imagem).
  const { data: heroProduct } = useGetAdminProductQuery(heroProductId!, {
    skip: heroProductId == null,
  });
  const heroImages = heroProduct?.images ?? [];

  const updateCta = (index: number, patch: Partial<HeroCta>) =>
    setHeroCtas((prev) =>
      prev.map((c, i) => (i === index ? { ...c, ...patch } : c)),
    );
  const addCta = () => setHeroCtas((prev) => [...prev, { ...emptyCta }]);
  const removeCta = (index: number) =>
    setHeroCtas((prev) => prev.filter((_, i) => i !== index));

  const toggleHighlight = (id: number) =>
    setHighlightIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  const moveHighlight = (index: number, dir: -1 | 1) =>
    setHighlightIds((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const productName = (id: number) =>
    products.find((p) => p.id === id)?.name ?? `#${id}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // CTAs incompletos são ignorados; valida os que têm algum conteúdo.
    const ctas = heroCtas
      .map((c) => ({
        label: c.label.trim(),
        href: c.href.trim(),
        variant: c.variant ?? "default",
      }))
      .filter((c) => c.label || c.href);
    if (ctas.some((c) => !c.label || !c.href)) {
      toast.error("Cada botão precisa de texto e link.");
      return;
    }

    try {
      await updateHome({
        heroTitle: heroTitle.trim() || null,
        heroSubtitle: heroSubtitle.trim() || null,
        heroCtas: ctas.length > 0 ? ctas : null,
        heroProductId,
        // Só mantém a imagem se ela pertence ao produto escolhido.
        heroImageId:
          heroImageId != null && heroImages.some((i) => i.id === heroImageId)
            ? heroImageId
            : null,
        highlightProductIds: highlightIds.length > 0 ? highlightIds : null,
      }).unwrap();
      toast.success("Vitrine atualizada.");
    } catch {
      toast.error("Erro ao salvar a vitrine.");
    }
  };

  return (
    <div className="mx-auto max-w-2xl p-4">
      <h1 className="mb-1 text-2xl font-medium tracking-tight">Vitrine</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Configure a área de destaque da página inicial. Campos em branco usam o
        padrão automático.
      </p>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Textos do hero */}
        <section className="space-y-4 rounded-xl bg-card p-6 shadow-sm">
          <h2 className="text-lg font-medium">Hero</h2>
          <div className="space-y-2">
            <Label htmlFor="hero-title">Título</Label>
            <Textarea
              id="hero-title"
              rows={2}
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              placeholder="Arte é expressão. É afeto. Manifesto!"
            />
            <p className="text-xs text-muted-foreground">
              Quebras de linha são respeitadas.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="hero-subtitle">Subtítulo</Label>
            <Textarea
              id="hero-subtitle"
              rows={3}
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
            />
          </div>
        </section>

        {/* Botões (CTAs) */}
        <section className="space-y-4 rounded-xl bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium">Botões</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addCta}
              disabled={heroCtas.length >= 4}
            >
              <Plus className="mr-1 h-4 w-4" /> Adicionar
            </Button>
          </div>
          {heroCtas.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Sem botões configurados — os botões padrão serão exibidos.
            </p>
          )}
          <div className="space-y-3">
            {heroCtas.map((cta, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_1fr_auto_auto] items-end gap-2"
              >
                <div className="space-y-1">
                  <Label className="text-xs">Texto</Label>
                  <Input
                    value={cta.label}
                    onChange={(e) => updateCta(i, { label: e.target.value })}
                    placeholder="Explorar obras"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Link</Label>
                  <Input
                    value={cta.href}
                    onChange={(e) => updateCta(i, { href: e.target.value })}
                    placeholder="/loja"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Estilo</Label>
                  <select
                    value={cta.variant ?? "default"}
                    onChange={(e) =>
                      updateCta(i, {
                        variant: e.target.value as "default" | "outline",
                      })
                    }
                    className="h-9 rounded-md border border-input bg-transparent px-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <option value="default">Primário</option>
                    <option value="outline">Contorno</option>
                  </select>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeCta(i)}
                  aria-label="Remover botão"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </section>

        {/* Obra do hero */}
        <section className="space-y-4 rounded-xl bg-card p-6 shadow-sm">
          <h2 className="text-lg font-medium">Obra em destaque</h2>
          <div className="space-y-2">
            <Label htmlFor="hero-product">Produto</Label>
            <select
              id="hero-product"
              value={heroProductId ?? ""}
              onChange={(e) => {
                const val = e.target.value ? Number(e.target.value) : null;
                setHeroProductId(val);
                setHeroImageId(null); // troca de produto reseta a imagem
              }}
              className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <option value="">Automático (destaque / mais recente)</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {!p.active ? " (inativo)" : ""}
                </option>
              ))}
            </select>
          </div>

          {heroProductId != null && (
            <div className="space-y-2">
              <Label>Imagem exibida no hero</Label>
              {heroImages.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Este produto não tem imagens cadastradas.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {heroImages.map((img) => {
                    const selected = heroImageId === img.id;
                    return (
                      <button
                        type="button"
                        key={img.id}
                        onClick={() => setHeroImageId(selected ? null : img.id)}
                        className={cn(
                          "relative aspect-[4/5] overflow-hidden rounded-lg border-2 transition-colors",
                          selected
                            ? "border-primary ring-2 ring-primary/40"
                            : "border-transparent hover:border-muted-foreground/40",
                        )}
                      >
                        <img
                          src={img.url}
                          alt={img.alt ?? ""}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Nenhuma selecionada = primeira imagem do produto.
              </p>
            </div>
          )}
        </section>

        {/* Grid de destaques */}
        <section className="space-y-4 rounded-xl bg-card p-6 shadow-sm">
          <h2 className="text-lg font-medium">Destaques (grid)</h2>
          <p className="text-sm text-muted-foreground">
            Sem seleção = os 4 produtos mais recentes. Marque os produtos e
            ajuste a ordem.
          </p>

          {highlightIds.length > 0 && (
            <ol className="space-y-2 rounded-lg border bg-muted/30 p-3">
              {highlightIds.map((id, i) => (
                <li key={id} className="flex items-center gap-2 text-sm">
                  <span className="w-5 text-muted-foreground">{i + 1}.</span>
                  <span className="flex-1 truncate">{productName(id)}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => moveHighlight(i, -1)}
                    disabled={i === 0}
                    aria-label="Mover para cima"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => moveHighlight(i, 1)}
                    disabled={i === highlightIds.length - 1}
                    aria-label="Mover para baixo"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => toggleHighlight(id)}
                    aria-label="Remover"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ol>
          )}

          <div className="max-h-72 space-y-1 overflow-y-auto rounded-lg border p-2">
            {products.map((p) => (
              <label
                key={p.id}
                className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 hover:bg-accent"
              >
                <Checkbox
                  checked={highlightIds.includes(p.id)}
                  onCheckedChange={() => toggleHighlight(p.id)}
                />
                <span className="flex-1 truncate text-sm">
                  {p.name}
                  {!p.active && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      (inativo)
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>
        </section>

        <div className="flex justify-end">
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Salvando..." : "Salvar vitrine"}
          </Button>
        </div>
      </form>
    </div>
  );
}
