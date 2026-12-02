import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import PageLoader from "@/components/common/PageLoader";
import {
  useGetAdminCollectionsQuery,
  useDeleteCollectionMutation,
} from "../../products/productsApi";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Pencil, Trash2, PlusCircle } from "lucide-react";

export default function AdminCollectionList() {
  const { data: collections, isLoading } = useGetAdminCollectionsQuery();
  const [deleteCollection] = useDeleteCollectionMutation();
  const navigate = useNavigate();
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const pending = collections?.find((c) => c.id === deleteId) ?? null;

  const handleDelete = async () => {
    if (deleteId == null) return;
    try {
      await deleteCollection(deleteId).unwrap();
      toast.success("Coleção excluída.");
    } catch {
      toast.error("Erro ao excluir coleção.");
    } finally {
      setDeleteId(null);
    }
  };

  if (isLoading) return <PageLoader label="Carregando coleções…" />;

  return (
    <div className="space-y-4 p-4 pb-20">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Coleções</h1>
          <p className="text-sm text-muted-foreground">
            Temas curatoriais exibidos na Home e usados para filtrar a loja.
          </p>
        </div>
        <Button
          onClick={() => navigate("/admin/colecoes/novo")}
          data-testid="collection-new"
        >
          <PlusCircle className="mr-2 h-4 w-4" />
          Nova coleção
        </Button>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">Ordem</TableHead>
              <TableHead>Título</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Acento</TableHead>
              <TableHead>Produtos</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {collections?.map((c) => (
              <TableRow key={c.id} data-testid={`collection-item-${c.id}`}>
                <TableCell className="text-muted-foreground">
                  {c.sortOrder}
                </TableCell>
                <TableCell className="font-medium">{c.title}</TableCell>
                <TableCell className="text-muted-foreground">
                  <code className="text-xs">{c.slug}</code>
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className={
                        "inline-block h-3 w-3 rounded-full " +
                        (c.accent === "red" ? "bg-brand-red" : "bg-primary")
                      }
                    />
                    {c.accent === "red" ? "Vermelho" : "Azul"}
                  </span>
                </TableCell>
                <TableCell>{c.productCount}</TableCell>
                <TableCell>
                  <Badge variant={c.active ? "default" : "secondary"}>
                    {c.active ? "Ativa" : "Inativa"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => navigate(`/admin/colecoes/${c.id}/editar`)}
                      data-testid={`collection-edit-${c.id}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteId(c.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {(!collections || collections.length === 0) && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center text-muted-foreground"
                >
                  Nenhuma coleção cadastrada.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={deleteId != null} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar exclusão</DialogTitle>
            <DialogDescription>
              {pending && pending.productCount > 0
                ? `Esta coleção tem ${pending.productCount} produto(s). Excluí-la não apaga os produtos — eles ficarão sem coleção.`
                : "Tem certeza que deseja excluir esta coleção? Esta ação não pode ser desfeita."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
