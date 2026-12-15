import { useParams, Link } from "react-router-dom";
import { toast } from "sonner";
import PageLoader from "@/components/common/PageLoader";
import {
  useGetOrderQuery,
  useUpdateOrderStatusMutation,
  useConfirmPaymentMutation,
} from "../../account/ordersApi";
import type { OrderStatus } from "../../account/orders.types";
import {
  ORDER_STATUS_LABELS,
  DELIVERY_METHOD_LABELS,
  PICKUP_NOTICE,
} from "../../account/orders.types";
import OrderStatusBadge from "../../account/OrderStatusBadge";
import { formatBRL, formatDateTime } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Próximas transições válidas (espelha o service do backend)
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  aguardando_pagamento: ["pago", "cancelado"],
  pago: ["enviado", "cancelado"],
  enviado: ["entregue", "cancelado"],
  entregue: [],
  // Reabertura de pedido cancelado por engano (re-baixa o estoque no backend).
  cancelado: ["aguardando_pagamento", "pago"],
};

export default function AdminOrderDetail() {
  const { id } = useParams<{ id: string }>();
  const orderId = Number(id);
  const { data: order, isLoading } = useGetOrderQuery(orderId);
  const [updateStatus, { isLoading: updating }] =
    useUpdateOrderStatusMutation();
  const [confirmPayment, { isLoading: confirming }] =
    useConfirmPaymentMutation();

  if (isLoading) return <PageLoader label="Carregando o pedido…" />;
  if (!order) return <div className="p-6">Pedido não encontrado.</div>;

  const reopening = order.status === "cancelado";

  const transition = async (status: OrderStatus) => {
    try {
      // "Confirmar pagamento" só no fluxo normal; ao reabrir um cancelado usamos
      // a transição genérica (que trata 409 de estoque insuficiente).
      if (status === "pago" && order.status === "aguardando_pagamento") {
        await confirmPayment(orderId).unwrap();
      } else {
        await updateStatus({ id: orderId, status }).unwrap();
      }
      toast.success(
        reopening
          ? `Pedido reaberto como "${ORDER_STATUS_LABELS[status]}".`
          : `Status atualizado para "${ORDER_STATUS_LABELS[status]}".`,
      );
    } catch (err) {
      const e = err as { data?: { error?: string } };
      toast.error(e?.data?.error ?? "Erro ao atualizar status.");
    }
  };

  const addr = order.shippingAddress;
  const busy = updating || confirming;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 pb-20">
      <Link
        to="/admin/pedidos"
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← Pedidos
      </Link>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">
            {order.orderNumber}
          </h1>
          <p className="text-sm text-muted-foreground">
            Criado em {formatDateTime(order.createdAt)}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      {/* Ações de transição */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Gestão do pedido</CardTitle>
        </CardHeader>
        <CardContent>
          {NEXT[order.status].length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Este pedido está finalizado ({ORDER_STATUS_LABELS[order.status]}).
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {NEXT[order.status].map((s) => (
                  <Button
                    key={s}
                    variant={s === "cancelado" ? "destructive" : "default"}
                    disabled={busy}
                    onClick={() => transition(s)}
                    data-testid={`transition-${s}`}
                  >
                    {reopening
                      ? `Reabrir como ${ORDER_STATUS_LABELS[s]}`
                      : s === "pago"
                        ? "Confirmar pagamento"
                        : `Marcar como ${ORDER_STATUS_LABELS[s]}`}
                  </Button>
                ))}
              </div>
              {reopening && (
                <p className="text-sm text-muted-foreground">
                  Reabrir volta o pedido ao fluxo e baixa novamente o estoque
                  dos itens. Se algum item estiver sem estoque suficiente, a
                  reabertura é bloqueada.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Cliente */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cliente</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          <p>{order.customerName}</p>
          <p className="text-muted-foreground">{order.customerEmail}</p>
          {order.customerPhone && (
            <p className="text-muted-foreground">{order.customerPhone}</p>
          )}
          <p className="mt-2 font-medium text-foreground">
            {DELIVERY_METHOD_LABELS[order.deliveryMethod]}
          </p>
          {order.deliveryMethod === "retirada" ? (
            <p className="text-muted-foreground">{PICKUP_NOTICE}</p>
          ) : addr ? (
            <p className="text-muted-foreground">
              {addr.street}, {addr.number}
              {addr.complement ? ` — ${addr.complement}` : ""} · {addr.district}{" "}
              · {addr.city}/{addr.state} · CEP {addr.cep}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {/* Itens */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Itens</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {order.items.map((it) => {
            const onSale =
              it.originalUnitPrice != null &&
              it.originalUnitPrice > it.unitPrice;
            return (
              <div key={it.id} className="flex justify-between">
                <span>
                  {it.quantity}× {it.productName}
                  {it.variantLabel && (
                    <span className="text-muted-foreground">
                      {" "}
                      — {it.variantLabel}
                    </span>
                  )}
                </span>
                {onSale ? (
                  <span className="flex items-baseline gap-2 whitespace-nowrap">
                    <span className="text-xs text-muted-foreground line-through">
                      {formatBRL((it.originalUnitPrice ?? 0) * it.quantity)}
                    </span>
                    <span className="text-brand-red">
                      {formatBRL(it.lineTotal)}
                    </span>
                  </span>
                ) : (
                  <span>{formatBRL(it.lineTotal)}</span>
                )}
              </div>
            );
          })}
          <div className="space-y-1 border-t pt-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatBRL(order.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Frete</span>
              <span>{formatBRL(order.shippingFee)}</span>
            </div>
            <div className="flex justify-between font-semibold">
              <span>Total</span>
              <span>{formatBRL(order.total)}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
