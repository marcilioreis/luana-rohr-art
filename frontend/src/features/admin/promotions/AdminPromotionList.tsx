import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import PageLoader from "@/components/common/PageLoader";
import {
  useGetPromotionsQuery,
  useDeletePromotionMutation,
} from "./promotionsApi";
import {
  DISCOUNT_TYPE_LABELS,
  SCOPE_LABELS,
  type Promotion,
} from "./promotions.types";
import { formatBRL, formatDate } from "@/utils/format";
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

const formatValue = (p: Promotion): string => {
  if (p.discountType === "percent") return `${p.discountValue}%`;
  if (p.discountType === "fixed") return `${formatBRL(p.discountValue)} OFF`;
  return formatBRL(p.discountValue);
};

const formatWindow = (p: Promotion): string => {
  if (!p.startsAt && !p.endsAt) return "Sem limite";
  return `${formatDate(p.startsAt)} → ${formatDate(p.endsAt)}`;
};

// Situação atual considerando active + janela de datas (auto-ativação).
const statusOf = (
  p: Promotion,
): { label: string; variant: "default" | "secondary" } => {
  if (!p.active) return { label: "Inativa", variant: "secondary" };
  const now = Date.now();
  if (p.startsAt && now < new Date(p.startsAt).getTime())
    return { label: "Agendada", variant: "secondary" };
  if (p.endsAt && now > new Date(p.endsAt).getTime())
    return { label: "Expirada", variant: "secondary" };
  return { label: "Ativa", variant: "default" };
};

export default function AdminPromotionList() {
  const { data: promotions, isLoading } = useGetPromotionsQuery();
  const [deletePromotion] = useDeletePromotionMutation();
  const navigate = useNavigate();
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const handleDelete = async () => {
    if (deleteId == null) return;
    try {
      await deletePromotion(deleteId).unwrap();
      toast.success("Promoção excluída.");
    } catch {
      toast.error("Erro ao excluir promoção.");
    } finally {
      setDeleteId(null);
    }
  };

  if (isLoading) return <PageLoader label="Carregando promoções…" />;

  return (
    <div className="space-y-4 p-4 pb-20">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Promoções</h1>
          <p className="text-sm text-muted-foreground">
            Descontos "De/Por" por produto, coleção ou loja inteira, com janela
            de datas.
          </p>
        </div>
        <Button
          onClick={() => navigate("/admin/promocoes/novo")}
          data-testid="promotion-new"
        >
          <PlusCircle className="mr-2 h-4 w-4" />
          Nova promoção
        </Button>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Desconto</TableHead>
              <TableHead>Escopo</TableHead>
              <TableHead>Vigência</TableHead>
              <TableHead>Prioridade</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {promotions?.map((p) => {
              const status = statusOf(p);
              return (
                <TableRow key={p.id} data-testid={`promotion-item-${p.id}`}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell>
                    <span className="text-muted-foreground">
                      {DISCOUNT_TYPE_LABELS[p.discountType]}
                    </span>
                    <span className="ml-2 font-medium">{formatValue(p)}</span>
                  </TableCell>
                  <TableCell>{SCOPE_LABELS[p.scope]}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatWindow(p)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {p.priority}
                  </TableCell>
                  <TableCell>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          navigate(`/admin/promocoes/${p.id}/editar`)
                        }
                        data-testid={`promotion-edit-${p.id}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteId(p.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {(!promotions || promotions.length === 0) && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center text-muted-foreground"
                >
                  Nenhuma promoção cadastrada.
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
              Tem certeza que deseja excluir esta promoção? Pedidos já feitos
              mantêm o preço cobrado; apenas a loja deixa de aplicar o desconto.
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
