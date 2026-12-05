import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  useCreateProductMutation,
  useUpdateProductMutation,
  useCreateVariantMutation,
  useUpdateVariantMutation,
  useDeleteVariantMutation,
  useUploadImageMutation,
  useDeleteImageMutation,
  useGetCollectionsQuery,
  useGetGalleryItemsQuery,
  useUploadGalleryImageMutation,
  useUpdateGalleryItemMutation,
  useDeleteGalleryItemMutation,
  useReorderGalleryItemsMutation,
  useAddInstagramItemMutation,
} from "../../products/productsApi";
import type {
  AdminProduct,
  AdminGalleryItem,
  ProductVariant,
  VariantAxisLabels,
  VariantPayload,
} from "../../products/products.types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Trash2, Plus, ArrowUp, ArrowDown } from "lucide-react";
import RelatedProductsEditor from "./RelatedProductsEditor";

interface Props {
  product?: AdminProduct;
}

const emptyVariant = (): VariantPayload => ({
  size: "",
  color: "",
  stock: 0,
  active: true,
});

export default function AdminProductForm({ product }: Props) {
  const navigate = useNavigate();
  const isEditing = Boolean(product);

  const [createProduct, { isLoading: creating }] = useCreateProductMutation();
  const [updateProduct, { isLoading: updating }] = useUpdateProductMutation();
  const [createVariant] = useCreateVariantMutation();
  const [uploadImage] = useUploadImageMutation();
  const [deleteImage] = useDeleteImageMutation();

  const { data: collections = [] } = useGetCollectionsQuery();

  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [basePrice, setBasePrice] = useState(String(product?.basePrice ?? ""));
  const [promoPrice, setPromoPrice] = useState(
    product?.promoPrice != null ? String(product.promoPrice) : "",
  );
  const [description, setDescription] = useState(product?.description ?? "");
  const [active, setActive] = useState(product?.active ?? true);
  const [featured, setFeatured] = useState(product?.featured ?? false);
  const [priceOnRequest, setPriceOnRequest] = useState(
    product?.priceOnRequest ?? false,
  );
  const [collectionId, setCollectionId] = useState<number | null>(
    product?.collectionId ?? null,
  );
  const [tags, setTags] = useState((product?.tags ?? []).join(", "));
  // Rótulos dos eixos de variação (ex.: "Dimensões" / "Material"). Guardados
  // em customStyle. Vazio = usa o padrão "Tamanho" / "Cor" na loja.
  const [sizeLabel, setSizeLabel] = useState(
    product?.customStyle?.sizeLabel ?? "",
  );
  const [colorLabel, setColorLabel] = useState(
    product?.customStyle?.colorLabel ?? "",
  );

  // Criação: variantes e imagens vão no payload
  const [newVariants, setNewVariants] = useState<VariantPayload[]>([
    emptyVariant(),
  ]);
  const [imageUrls, setImageUrls] = useState<string[]>([""]);

  // Edição: adicionar variante inline
  const [addVariant, setAddVariant] = useState<VariantPayload>(emptyVariant());

  const parsedTags = tags
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const buildCustomStyle = (): VariantAxisLabels | null => {
    const cs: VariantAxisLabels = {};
    if (sizeLabel.trim()) cs.sizeLabel = sizeLabel.trim();
    if (colorLabel.trim()) cs.colorLabel = colorLabel.trim();
    return Object.keys(cs).length ? cs : null;
  };

  // Converte o campo de preço promocional em número ou null; valida contra o base.
  const parsePromoPrice = (base: number): number | null | false => {
    if (!promoPrice.trim()) return null;
    const value = Number(promoPrice);
    if (!(value > 0)) {
      toast.error("Preço promocional inválido.");
      return false;
    }
    if (value >= base) {
      toast.error("Preço promocional deve ser menor que o preço base.");
      return false;
    }
    return value;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(basePrice);
    if (!name.trim() || !(price > 0)) {
      toast.error("Informe nome e preço base válido.");
      return;
    }
    const promo = parsePromoPrice(price);
    if (promo === false) return;
    const variants = newVariants
      .filter((v) => v.size.trim())
      .map((v) => ({
        ...v,
        size: v.size.trim(),
        color: v.color?.trim() || null,
      }));
    const images = imageUrls.filter((u) => u.trim()).map((url) => ({ url }));
    try {
      await createProduct({
        name: name.trim(),
        slug: slug.trim() || undefined,
        basePrice: price,
        promoPrice: promo,
        description: description.trim() || null,
        active,
        featured,
        priceOnRequest,
        collectionId,
        tags: parsedTags,
        customStyle: buildCustomStyle(),
        variants,
        images,
      }).unwrap();
      toast.success("Produto criado.");
      navigate("/admin/produtos");
    } catch {
      toast.error("Erro ao criar produto.");
    }
  };

  const handleSaveFields = async () => {
    if (!product) return;
    const price = Number(basePrice);
    const promo = parsePromoPrice(price);
    if (promo === false) return;
    try {
      await updateProduct({
        id: product.id,
        body: {
          name: name.trim(),
          slug: slug.trim() || undefined,
          basePrice: price,
          promoPrice: promo,
          description: description.trim() || null,
          active,
          featured,
          priceOnRequest,
          collectionId,
          tags: parsedTags,
          customStyle: buildCustomStyle(),
        },
      }).unwrap();
      toast.success("Dados atualizados.");
    } catch {
      toast.error("Erro ao atualizar.");
    }
  };

  const handleAddVariant = async () => {
    if (!product) return;
    if (!addVariant.size.trim()) {
      toast.error("Informe o tamanho.");
      return;
    }
    try {
      await createVariant({
        productId: product.id,
        body: {
          ...addVariant,
          size: addVariant.size.trim(),
          color: addVariant.color?.trim() || null,
        },
      }).unwrap();
      setAddVariant(emptyVariant());
      toast.success("Variante adicionada.");
    } catch {
      toast.error("Erro ao adicionar variante.");
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!product) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const result = reader.result as string;
      const contentBase64 = result.split(",")[1];
      try {
        await uploadImage({
          productId: product.id,
          fileName: file.name,
          contentBase64,
          mimeType: file.type,
          alt: name,
        }).unwrap();
        toast.success("Imagem enviada.");
      } catch {
        toast.error("Erro ao enviar imagem.");
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 pb-20">
      <h1 className="text-2xl font-medium tracking-tight">
        {isEditing ? "Editar produto" : "Novo produto"}
      </h1>

      <form
        onSubmit={handleCreate}
        className="space-y-5 rounded-xl border bg-card p-6"
      >
        <div className="space-y-2">
          <Label>Nome</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-testid="prod-name"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="prod-slug">URL (slug)</Label>
          <Input
            id="prod-slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            data-testid="prod-slug"
            placeholder="gerado a partir do nome se vazio"
          />
          <p className="text-xs text-muted-foreground">
            Endereço da página: <code>/produto/{slug || "…"}</code>. Deixe em
            branco para gerar do nome. Alterar muda o link do produto.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Preço base (R$)</Label>
            <Input
              type="number"
              step="0.01"
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
              data-testid="prod-price"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="prod-promo-price">Preço promocional (R$)</Label>
            <Input
              id="prod-promo-price"
              type="number"
              step="0.01"
              value={promoPrice}
              onChange={(e) => setPromoPrice(e.target.value)}
              data-testid="prod-promo-price"
              placeholder="opcional"
            />
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-3">
          <Switch
            checked={active}
            onCheckedChange={setActive}
            id="prod-active"
          />
          <Label htmlFor="prod-active" className="cursor-pointer">
            Ativo
          </Label>
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">
          Preço promocional: quando preenchido e menor que o preço base, a loja
          mostra “De/Por”. Deixe em branco para não ter promoção.
        </p>
        <div className="space-y-2">
          <Label htmlFor="prod-collection">Coleção</Label>
          <select
            id="prod-collection"
            value={collectionId ?? ""}
            onChange={(e) =>
              setCollectionId(e.target.value ? Number(e.target.value) : null)
            }
            data-testid="prod-collection"
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <option value="">— Sem coleção —</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-3">
          <Switch
            checked={featured}
            onCheckedChange={setFeatured}
            id="prod-featured"
            data-testid="prod-featured"
          />
          <Label htmlFor="prod-featured" className="cursor-pointer">
            Destaque na Home
            <span className="ml-1 font-normal text-muted-foreground">
              — aparece no hero da página inicial
            </span>
          </Label>
        </div>
        <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-3">
          <Switch
            checked={priceOnRequest}
            onCheckedChange={setPriceOnRequest}
            id="prod-price-on-request"
            data-testid="prod-price-on-request"
          />
          <Label htmlFor="prod-price-on-request" className="cursor-pointer">
            Preço sob consulta
            <span className="ml-1 font-normal text-muted-foreground">
              — esconde preço e carrinho; mostra botão do WhatsApp da artista
            </span>
          </Label>
        </div>
        <div className="space-y-2">
          <Label>Descrição</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </div>
        <div className="space-y-2">
          <Label>Tags (separadas por vírgula)</Label>
          <Input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="aquarela, botânica"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="prod-size-label">Rótulo do 1º eixo</Label>
            <Input
              id="prod-size-label"
              value={sizeLabel}
              onChange={(e) => setSizeLabel(e.target.value)}
              placeholder="Tamanho"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="prod-color-label">Rótulo do 2º eixo</Label>
            <Input
              id="prod-color-label"
              value={colorLabel}
              onChange={(e) => setColorLabel(e.target.value)}
              placeholder="Cor"
            />
          </div>
          <p className="col-span-2 text-xs text-muted-foreground">
            Como os eixos de variação aparecem na loja. Ex.: para quadros use{" "}
            <code>Dimensões</code> e <code>Material</code>. Em branco = padrão
            (Tamanho / Cor). Deixe o 2º eixo das variantes vazio para peças sem
            cor/material.
          </p>
        </div>

        {!isEditing && (
          <>
            {/* Variantes na criação */}
            <div className="space-y-2">
              <Label>Variantes (tamanho / cor opcional / estoque)</Label>
              {newVariants.map((v, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    placeholder="Tam."
                    value={v.size}
                    onChange={(e) =>
                      setNewVariants((arr) =>
                        arr.map((x, j) =>
                          j === i ? { ...x, size: e.target.value } : x,
                        ),
                      )
                    }
                  />
                  <Input
                    placeholder="Cor/Material (opcional)"
                    value={v.color ?? ""}
                    onChange={(e) =>
                      setNewVariants((arr) =>
                        arr.map((x, j) =>
                          j === i ? { ...x, color: e.target.value } : x,
                        ),
                      )
                    }
                  />
                  <Input
                    type="number"
                    placeholder="Estoque"
                    value={v.stock}
                    onChange={(e) =>
                      setNewVariants((arr) =>
                        arr.map((x, j) =>
                          j === i ? { ...x, stock: Number(e.target.value) } : x,
                        ),
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setNewVariants((arr) => arr.filter((_, j) => j !== i))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setNewVariants((a) => [...a, emptyVariant()])}
              >
                <Plus className="mr-1 h-4 w-4" /> Variante
              </Button>
            </div>

            {/* Imagens por URL na criação */}
            <div className="space-y-2">
              <Label>Imagens (URL)</Label>
              {imageUrls.map((u, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    placeholder="https://..."
                    value={u}
                    onChange={(e) =>
                      setImageUrls((arr) =>
                        arr.map((x, j) => (j === i ? e.target.value : x)),
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setImageUrls((arr) => arr.filter((_, j) => j !== i))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setImageUrls((a) => [...a, ""])}
              >
                <Plus className="mr-1 h-4 w-4" /> Imagem
              </Button>
            </div>
          </>
        )}

        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/admin/produtos")}
          >
            Cancelar
          </Button>
          {isEditing ? (
            <Button
              type="button"
              onClick={handleSaveFields}
              disabled={updating}
            >
              {updating ? "Salvando..." : "Salvar dados"}
            </Button>
          ) : (
            <Button type="submit" disabled={creating} data-testid="prod-submit">
              {creating ? "Criando..." : "Criar produto"}
            </Button>
          )}
        </div>
      </form>

      {/* Edição: variantes e imagens existentes */}
      {isEditing && product && (
        <>
          <div className="space-y-3 rounded-xl border bg-card p-6">
            <h2 className="font-semibold">Variantes</h2>
            <p className="text-xs text-muted-foreground">
              Edite cada variante e clique em Salvar. Deixe a cor/material em
              branco para peças sem esse eixo (ex.: remover um antigo “N/A”).
            </p>
            {product.variants.map((v) => (
              <VariantEditRow key={v.id} variant={v} productId={product.id} />
            ))}
            <div className="flex gap-2 border-t pt-3">
              <Input
                placeholder="Tam."
                value={addVariant.size}
                onChange={(e) =>
                  setAddVariant((v) => ({ ...v, size: e.target.value }))
                }
              />
              <Input
                placeholder="Cor/Material (opcional)"
                value={addVariant.color ?? ""}
                onChange={(e) =>
                  setAddVariant((v) => ({ ...v, color: e.target.value }))
                }
              />
              <Input
                type="number"
                placeholder="Estoque"
                value={addVariant.stock}
                onChange={(e) =>
                  setAddVariant((v) => ({
                    ...v,
                    stock: Number(e.target.value),
                  }))
                }
              />
              <Button type="button" onClick={handleAddVariant}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border bg-card p-6">
            <h2 className="font-semibold">Imagens</h2>
            <div className="flex flex-wrap gap-3">
              {product.images.map((img) => (
                <div key={img.id} className="relative">
                  <img
                    src={img.url}
                    alt={img.alt ?? ""}
                    className="h-24 w-20 rounded object-cover"
                  />
                  <Button
                    variant="destructive"
                    size="icon"
                    className="absolute -right-2 -top-2 h-6 w-6"
                    onClick={() =>
                      deleteImage({ imageId: img.id, productId: product.id })
                        .unwrap()
                        .then(() => toast.success("Imagem removida."))
                        .catch(() => toast.error("Erro ao remover."))
                    }
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
            <Input type="file" accept="image/*" onChange={handleUpload} />
          </div>

          <GalleryManager product={product} />

          <div className="space-y-3 rounded-xl border bg-card p-6">
            <h2 className="font-semibold">Produtos relacionados</h2>
            <RelatedProductsEditor productId={product.id} />
          </div>
        </>
      )}
    </div>
  );
}

// Linha de variante editável (edição inline): permite ajustar tamanho, cor/
// material (opcional — em branco vira null), estoque e preço, ou remover.
function VariantEditRow({
  variant,
  productId,
}: {
  variant: ProductVariant;
  productId: number;
}) {
  const [updateVariant, { isLoading: saving }] = useUpdateVariantMutation();
  const [deleteVariant, { isLoading: deleting }] = useDeleteVariantMutation();

  const [size, setSize] = useState(variant.size);
  const [color, setColor] = useState(variant.color ?? "");
  const [stock, setStock] = useState(String(variant.stock));
  const [price, setPrice] = useState(
    variant.price != null ? String(variant.price) : "",
  );
  const [promoPrice, setPromoPrice] = useState(
    variant.promoPrice != null ? String(variant.promoPrice) : "",
  );

  const handleSave = async () => {
    if (!size.trim()) {
      toast.error("Informe o tamanho.");
      return;
    }
    const priceNum = price.trim() ? Number(price) : null;
    if (priceNum != null && !(priceNum > 0)) {
      toast.error("Preço inválido.");
      return;
    }
    const promoNum = promoPrice.trim() ? Number(promoPrice) : null;
    if (promoNum != null && !(promoNum > 0)) {
      toast.error("Preço promocional inválido.");
      return;
    }
    // "De" da variante é seu price, ou o preço base do produto se não houver.
    const regular = priceNum ?? undefined;
    if (promoNum != null && regular != null && promoNum >= regular) {
      toast.error("Preço promocional deve ser menor que o preço da variante.");
      return;
    }
    try {
      await updateVariant({
        variantId: variant.id,
        productId,
        body: {
          size: size.trim(),
          color: color.trim() || null,
          stock: Number(stock) || 0,
          price: priceNum,
          promoPrice: promoNum,
        },
      }).unwrap();
      toast.success("Variante atualizada.");
    } catch {
      toast.error("Erro ao salvar variante.");
    }
  };

  const handleDelete = () => {
    deleteVariant({ variantId: variant.id, productId })
      .unwrap()
      .then(() => toast.success("Variante removida."))
      .catch(() => toast.error("Erro ao remover."));
  };

  return (
    <div className="flex flex-wrap items-center gap-2 border-b pb-2">
      <Input
        className="w-24"
        placeholder="Tam."
        value={size}
        onChange={(e) => setSize(e.target.value)}
      />
      <Input
        className="w-40"
        placeholder="Cor/Material (opcional)"
        value={color}
        onChange={(e) => setColor(e.target.value)}
      />
      <Input
        className="w-20"
        type="number"
        placeholder="Estoque"
        value={stock}
        onChange={(e) => setStock(e.target.value)}
      />
      <Input
        className="w-24"
        type="number"
        step="0.01"
        placeholder="Preço (opc.)"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
      />
      <Input
        className="w-24"
        type="number"
        step="0.01"
        placeholder="Promo (opc.)"
        value={promoPrice}
        onChange={(e) => setPromoPrice(e.target.value)}
      />
      <Button type="button" size="sm" onClick={handleSave} disabled={saving}>
        {saving ? "..." : "Salvar"}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={handleDelete}
        disabled={deleting}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

// Galeria de conteúdo da PDP: título da seção (campo do produto) + itens
// (imagens no R2) com legenda, ativar/desativar, reordenar (↑/↓) e excluir.
// Só aparece na loja quando há item ativo. Instagram entra na Fase 3.
function GalleryManager({ product }: { product: AdminProduct }) {
  const productId = product.id;
  const { data: items = [], isLoading } = useGetGalleryItemsQuery(productId);
  const [uploadGalleryImage, { isLoading: uploading }] =
    useUploadGalleryImageMutation();
  const [reorderGalleryItems] = useReorderGalleryItemsMutation();
  const [addInstagramItem, { isLoading: addingIg }] =
    useAddInstagramItemMutation();
  const [updateProduct, { isLoading: savingTitle }] =
    useUpdateProductMutation();

  const [title, setTitle] = useState(product.galleryTitle ?? "");
  const [igUrl, setIgUrl] = useState("");

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const input = e.target;
    const reader = new FileReader();
    reader.onload = async () => {
      const result = reader.result as string;
      const contentBase64 = result.split(",")[1];
      try {
        await uploadGalleryImage({
          productId,
          fileName: file.name,
          contentBase64,
          mimeType: file.type,
          alt: product.name,
        }).unwrap();
        toast.success("Item adicionado à galeria.");
      } catch {
        toast.error("Erro ao enviar item.");
      } finally {
        input.value = "";
      }
    };
    reader.readAsDataURL(file);
  };

  // Troca a posição do item com o vizinho e persiste a nova ordem completa.
  const move = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= items.length) return;
    const ids = items.map((it) => it.id);
    [ids[index], ids[next]] = [ids[next], ids[index]];
    reorderGalleryItems({ productId, orderedIds: ids })
      .unwrap()
      .catch(() => toast.error("Erro ao reordenar."));
  };

  const saveTitle = () => {
    updateProduct({
      id: productId,
      body: { galleryTitle: title.trim() || null },
    })
      .unwrap()
      .then(() => toast.success("Título da galeria salvo."))
      .catch(() => toast.error("Erro ao salvar título."));
  };

  const handleAddInstagram = async () => {
    const url = igUrl.trim();
    if (!url) {
      toast.error("Cole o link de um post do Instagram.");
      return;
    }
    try {
      await addInstagramItem({ productId, url }).unwrap();
      setIgUrl("");
      toast.success("Post do Instagram adicionado.");
    } catch {
      toast.error("Link inválido. Use um post público (/p/, /reel/ ou /tv/).");
    }
  };

  return (
    <div className="space-y-4 rounded-xl border bg-card p-6">
      <div>
        <h2 className="font-semibold">Galeria de conteúdo</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Fotos extras/lifestyle exibidas na página do produto, entre as
          informações e os produtos relacionados. A seção só aparece na loja se
          houver ao menos um item ativo.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="gallery-title">Título da seção (opcional)</Label>
        <div className="flex gap-2">
          <Input
            id="gallery-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Galeria"
            maxLength={120}
          />
          <Button
            type="button"
            variant="outline"
            onClick={saveTitle}
            disabled={savingTitle}
          >
            {savingTitle ? "..." : "Salvar"}
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando itens...</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum item ainda. Adicione imagens abaixo.
          </p>
        ) : (
          items.map((item, i) => (
            <GalleryItemRow
              key={item.id}
              item={item}
              productId={productId}
              isFirst={i === 0}
              isLast={i === items.length - 1}
              onMove={(dir) => move(i, dir)}
            />
          ))
        )}
      </div>

      <div className="border-t pt-3">
        <Label htmlFor="gallery-upload" className="text-sm">
          Adicionar imagem
        </Label>
        <Input
          id="gallery-upload"
          type="file"
          accept="image/*"
          onChange={handleUpload}
          disabled={uploading}
          className="mt-1"
        />
      </div>

      <div className="border-t pt-3">
        <Label htmlFor="gallery-instagram" className="text-sm">
          Adicionar post do Instagram
        </Label>
        <div className="mt-1 flex gap-2">
          <Input
            id="gallery-instagram"
            value={igUrl}
            onChange={(e) => setIgUrl(e.target.value)}
            placeholder="https://www.instagram.com/p/..."
          />
          <Button
            type="button"
            variant="outline"
            onClick={handleAddInstagram}
            disabled={addingIg}
          >
            {addingIg ? "..." : "Adicionar"}
          </Button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Link de post público (/p/, /reel/ ou /tv/). O embed é resolvido
          automaticamente; se falhar, aparece como link “ver no Instagram”.
        </p>
      </div>
    </div>
  );
}

// Linha de item da galeria: miniatura, legenda (salva ao clicar em Salvar),
// alternar ativo, reordenar e excluir.
function GalleryItemRow({
  item,
  productId,
  isFirst,
  isLast,
  onMove,
}: {
  item: AdminGalleryItem;
  productId: number;
  isFirst: boolean;
  isLast: boolean;
  onMove: (dir: -1 | 1) => void;
}) {
  const [updateGalleryItem, { isLoading: saving }] =
    useUpdateGalleryItemMutation();
  const [deleteGalleryItem, { isLoading: deleting }] =
    useDeleteGalleryItemMutation();

  const [caption, setCaption] = useState(item.caption ?? "");

  const saveCaption = () => {
    updateGalleryItem({
      itemId: item.id,
      productId,
      body: { caption: caption.trim() || null },
    })
      .unwrap()
      .then(() => toast.success("Legenda salva."))
      .catch(() => toast.error("Erro ao salvar legenda."));
  };

  const toggleActive = (active: boolean) => {
    updateGalleryItem({ itemId: item.id, productId, body: { active } })
      .unwrap()
      .catch(() => toast.error("Erro ao atualizar."));
  };

  const toggleHideCaption = (hideCaption: boolean) => {
    updateGalleryItem({ itemId: item.id, productId, body: { hideCaption } })
      .unwrap()
      .catch(() => toast.error("Erro ao atualizar."));
  };

  const toggleThumbnail = (thumb: boolean) => {
    updateGalleryItem({
      itemId: item.id,
      productId,
      body: { displayMode: thumb ? "thumbnail" : "embed" },
    })
      .unwrap()
      .catch(() => toast.error("Erro ao atualizar."));
  };

  const handleDelete = () => {
    deleteGalleryItem({ itemId: item.id, productId })
      .unwrap()
      .then(() => toast.success("Item removido."))
      .catch(() => toast.error("Erro ao remover."));
  };

  const captionDirty = (item.caption ?? "") !== caption;

  return (
    <div className="flex items-center gap-3 rounded-lg border p-2">
      {item.type === "image" ? (
        <img
          src={item.url}
          alt={item.alt ?? ""}
          className="h-16 w-16 shrink-0 rounded object-cover"
        />
      ) : (
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded bg-muted text-xs text-muted-foreground">
          IG
        </div>
      )}

      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex gap-2">
          <Input
            placeholder="Legenda (opcional)"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={300}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={saveCaption}
            disabled={saving || !captionDirty}
          >
            Salvar
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            checked={item.active}
            onCheckedChange={toggleActive}
            id={`gallery-active-${item.id}`}
          />
          <Label
            htmlFor={`gallery-active-${item.id}`}
            className="cursor-pointer text-xs text-muted-foreground"
          >
            {item.active ? "Visível na loja" : "Oculto"}
          </Label>
        </div>
        {item.type === "instagram" && (
          <>
            <div className="flex items-center gap-2">
              <Switch
                checked={item.displayMode === "thumbnail"}
                onCheckedChange={toggleThumbnail}
                id={`gallery-thumb-${item.id}`}
              />
              <Label
                htmlFor={`gallery-thumb-${item.id}`}
                className="cursor-pointer text-xs text-muted-foreground"
              >
                Exibir só a imagem de capa (sem embed)
              </Label>
            </div>
            {item.displayMode !== "thumbnail" && (
              <div className="flex items-center gap-2">
                <Switch
                  checked={item.hideCaption}
                  onCheckedChange={toggleHideCaption}
                  id={`gallery-hidecap-${item.id}`}
                />
                <Label
                  htmlFor={`gallery-hidecap-${item.id}`}
                  className="cursor-pointer text-xs text-muted-foreground"
                >
                  Ocultar legenda do post no embed
                </Label>
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label="Mover para cima"
          onClick={() => onMove(-1)}
          disabled={isFirst}
        >
          <ArrowUp className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label="Mover para baixo"
          onClick={() => onMove(1)}
          disabled={isLast}
        >
          <ArrowDown className="h-4 w-4" />
        </Button>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Excluir item"
        onClick={handleDelete}
        disabled={deleting}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}
