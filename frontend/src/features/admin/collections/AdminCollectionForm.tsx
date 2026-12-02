import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  useCreateCollectionMutation,
  useUpdateCollectionMutation,
} from "../../products/productsApi";
import type { AdminCollection } from "../../products/products.types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface AdminCollectionFormProps {
  collection?: AdminCollection;
}

export default function AdminCollectionForm({
  collection,
}: AdminCollectionFormProps) {
  const navigate = useNavigate();
  const isEditing = Boolean(collection);

  const [createCollection, { isLoading: isCreating }] =
    useCreateCollectionMutation();
  const [updateCollection, { isLoading: isUpdating }] =
    useUpdateCollectionMutation();

  const [title, setTitle] = useState(() => collection?.title ?? "");
  const [slug, setSlug] = useState(() => collection?.slug ?? "");
  const [subtitle, setSubtitle] = useState(() => collection?.subtitle ?? "");
  const [accent, setAccent] = useState<"blue" | "red">(
    () => collection?.accent ?? "blue",
  );
  const [sortOrder, setSortOrder] = useState(() =>
    String(collection?.sortOrder ?? 0),
  );
  const [active, setActive] = useState(() => collection?.active ?? true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Informe o título da coleção.");
      return;
    }
    const payload = {
      title: title.trim(),
      slug: slug.trim() || undefined,
      subtitle: subtitle.trim() || null,
      accent,
      sortOrder: Number(sortOrder) || 0,
      active,
    };
    try {
      if (isEditing && collection) {
        await updateCollection({ id: collection.id, body: payload }).unwrap();
        toast.success("Coleção atualizada.");
      } else {
        await createCollection(payload).unwrap();
        toast.success("Coleção criada.");
      }
      navigate("/admin/colecoes");
    } catch {
      toast.error("Erro ao salvar coleção.");
    }
  };

  return (
    <div className="mx-auto max-w-xl p-4">
      <h1 className="mb-6 text-2xl font-medium tracking-tight">
        {isEditing ? "Editar coleção" : "Nova coleção"}
      </h1>
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl bg-card p-6 shadow-sm"
      >
        <div className="space-y-2">
          <Label htmlFor="col-title">Título</Label>
          <Input
            id="col-title"
            data-testid="col-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="col-slug">Slug</Label>
          <Input
            id="col-slug"
            data-testid="col-slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="gerado do título"
          />
          <p className="text-xs text-muted-foreground">
            Usado no filtro da loja: <code>/loja?colecao={slug || "…"}</code>.
            Deixe em branco para gerar do título.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="col-subtitle">Subtítulo</Label>
          <Textarea
            id="col-subtitle"
            data-testid="col-subtitle"
            rows={2}
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Texto curto exibido no topo da coleção"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="col-accent">Cor de acento</Label>
            <select
              id="col-accent"
              data-testid="col-accent"
              value={accent}
              onChange={(e) => setAccent(e.target.value as "blue" | "red")}
              className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <option value="blue">Azul</option>
              <option value="red">Vermelho</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="col-sort">Ordem</Label>
            <Input
              id="col-sort"
              data-testid="col-sort"
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-3">
          <Switch
            checked={active}
            onCheckedChange={setActive}
            id="col-active"
            data-testid="col-active"
          />
          <Label htmlFor="col-active" className="cursor-pointer">
            Ativa
            <span className="ml-1 font-normal text-muted-foreground">
              — coleções inativas não aparecem na loja
            </span>
          </Label>
        </div>

        <div className="flex gap-3">
          <Button
            variant="outline"
            type="button"
            onClick={() => navigate("/admin/colecoes")}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={isCreating || isUpdating}>
            {isCreating || isUpdating ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </div>
  );
}
