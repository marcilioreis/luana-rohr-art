import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  useCreatePromotionMutation,
  useUpdatePromotionMutation,
} from "./promotionsApi";
import {
  DISCOUNT_TYPE_LABELS,
  SCOPE_LABELS,
  type DiscountType,
  type Promotion,
  type PromotionScope,
} from "./promotions.types";
import {
  useGetAdminProductsQuery,
  useGetAdminCollectionsQuery,
} from "../../products/productsApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

interface Props {
  promotion?: Promotion;
}

const DISCOUNT_TYPES: DiscountType[] = ["percent", "fixed", "final_price"];
const SCOPES: PromotionScope[] = ["product", "collection", "store"];

// ISO (UTC) → valor de <input type="datetime-local"> no fuso local.
const toLocalInput = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const d = new Date(iso);
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};
// valor do input (local) → ISO UTC, ou null se vazio.
const toIso = (value: string): string | null =>
  value ? new Date(value).toISOString() : null;

export default function AdminPromotionForm({ promotion }: Props) {
  const navigate = useNavigate();
  const isEditing = Boolean(promotion);

  const [createPromotion, { isLoading: creating }] =
    useCreatePromotionMutation();
  const [updatePromotion, { isLoading: updating }] =
    useUpdatePromotionMutation();

  const { data: products = [] } = useGetAdminProductsQuery();
  const { data: collections = [] } = useGetAdminCollectionsQuery();

  const [name, setName] = useState(promotion?.name ?? "");
  const [description, setDescription] = useState(promotion?.description ?? "");
  const [discountType, setDiscountType] = useState<DiscountType>(
    promotion?.discountType ?? "percent",
  );
  const [discountValue, setDiscountValue] = useState(
    promotion?.discountValue != null ? String(promotion.discountValue) : "",
  );
  const [scope, setScope] = useState<PromotionScope>(
    promotion?.scope ?? "product",
  );
  const [productIds, setProductIds] = useState<number[]>(
    promotion?.productIds ?? [],
  );
  const [collectionIds, setCollectionIds] = useState<number[]>(
    promotion?.collectionIds ?? [],
  );
  const [startsAt, setStartsAt] = useState(toLocalInput(promotion?.startsAt));
  const [endsAt, setEndsAt] = useState(toLocalInput(promotion?.endsAt));
  const [priority, setPriority] = useState(String(promotion?.priority ?? 0));
  const [active, setActive] = useState(promotion?.active ?? true);

  const toggle = (id: number, list: number[], setList: (v: number[]) => void) =>
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const valueHint =
    discountType === "percent"
      ? "Percentual de 0 a 100 (ex.: 20 = 20% OFF)."
      : discountType === "fixed"
        ? "Valor em R$ a subtrair do preço (ex.: 10 = R$10 OFF)."
        : "Preço final “por” em R$ (ex.: 59,90).";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(discountValue);
    if (!name.trim() || !(value > 0)) {
      toast.error("Informe nome e valor de desconto válido.");
      return;
    }
    if (discountType === "percent" && value > 100) {
      toast.error("Percentual deve ser no máximo 100.");
      return;
    }
    if (scope === "product" && productIds.length === 0) {
      toast.error("Selecione ao menos um produto.");
      return;
    }
    if (scope === "collection" && collectionIds.length === 0) {
      toast.error("Selecione ao menos uma coleção.");
      return;
    }
    const startIso = toIso(startsAt);
    const endIso = toIso(endsAt);
    if (startIso && endIso && new Date(endIso) <= new Date(startIso)) {
      toast.error("O término deve ser após o início.");
      return;
    }

    const body = {
      name: name.trim(),
      description: description.trim() || null,
      discountType,
      discountValue: value,
      scope,
      startsAt: startIso,
      endsAt: endIso,
      active,
      priority: Number(priority) || 0,
      productIds: scope === "product" ? productIds : [],
      collectionIds: scope === "collection" ? collectionIds : [],
    };

    try {
      if (isEditing && promotion) {
        await updatePromotion({ id: promotion.id, body }).unwrap();
        toast.success("Promoção atualizada.");
      } else {
        await createPromotion(body).unwrap();
        toast.success("Promoção criada.");
      }
      navigate("/admin/promocoes");
    } catch {
      toast.error("Erro ao salvar promoção.");
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 pb-20">
      <h1 className="text-2xl font-medium tracking-tight">
        {isEditing ? "Editar promoção" : "Nova promoção"}
      </h1>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-xl border bg-card p-6"
      >
        <div className="space-y-2">
          <Label>Nome</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-testid="promo-name"
            placeholder="Ex.: Semana da Arte"
            required
          />
        </div>

        <div className="space-y-2">
          <Label>Descrição (opcional)</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="promo-type">Tipo de desconto</Label>
            <select
              id="promo-type"
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as DiscountType)}
              data-testid="promo-type"
              className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {DISCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {DISCOUNT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label>Valor</Label>
            <Input
              type="number"
              step="0.01"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              data-testid="promo-value"
              required
            />
          </div>
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">{valueHint}</p>

        <div className="space-y-2">
          <Label htmlFor="promo-scope">Escopo</Label>
          <select
            id="promo-scope"
            value={scope}
            onChange={(e) => setScope(e.target.value as PromotionScope)}
            data-testid="promo-scope"
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {SCOPES.map((s) => (
              <option key={s} value={s}>
                {SCOPE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>

        {scope === "product" && (
          <div className="space-y-2">
            <Label>Produtos</Label>
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border p-2">
              {products.map((p) => (
                <label
                  key={p.id}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted"
                >
                  <input
                    type="checkbox"
                    checked={productIds.includes(p.id)}
                    onChange={() => toggle(p.id, productIds, setProductIds)}
                  />
                  {p.name}
                </label>
              ))}
              {products.length === 0 && (
                <p className="px-2 py-1 text-sm text-muted-foreground">
                  Nenhum produto cadastrado.
                </p>
              )}
            </div>
          </div>
        )}

        {scope === "collection" && (
          <div className="space-y-2">
            <Label>Coleções</Label>
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border p-2">
              {collections.map((c) => (
                <label
                  key={c.id}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted"
                >
                  <input
                    type="checkbox"
                    checked={collectionIds.includes(c.id)}
                    onChange={() =>
                      toggle(c.id, collectionIds, setCollectionIds)
                    }
                  />
                  {c.title}
                </label>
              ))}
              {collections.length === 0 && (
                <p className="px-2 py-1 text-sm text-muted-foreground">
                  Nenhuma coleção cadastrada.
                </p>
              )}
            </div>
          </div>
        )}

        {scope === "store" && (
          <p className="rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
            A promoção vale para todos os produtos ativos da loja (exceto peças
            “sob consulta”).
          </p>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="promo-starts">Início (opcional)</Label>
            <Input
              id="promo-starts"
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              data-testid="promo-starts"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="promo-ends">Término (opcional)</Label>
            <Input
              id="promo-ends"
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              data-testid="promo-ends"
            />
          </div>
          <p className="col-span-2 -mt-2 text-xs text-muted-foreground">
            Sem datas, a promoção vale enquanto estiver ativa. Com datas, ativa
            e expira sozinha.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="promo-priority">Prioridade</Label>
            <Input
              id="promo-priority"
              type="number"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Desempate quando duas promoções dão o mesmo preço (maior vence).
            </p>
          </div>
          <div className="flex items-end gap-2 pb-6">
            <Switch
              checked={active}
              onCheckedChange={setActive}
              id="promo-active"
            />
            <Label htmlFor="promo-active">Ativa</Label>
          </div>
        </div>

        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/admin/promocoes")}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={creating || updating}
            data-testid="promo-submit"
          >
            {creating || updating
              ? "Salvando..."
              : isEditing
                ? "Salvar"
                : "Criar promoção"}
          </Button>
        </div>
      </form>
    </div>
  );
}
