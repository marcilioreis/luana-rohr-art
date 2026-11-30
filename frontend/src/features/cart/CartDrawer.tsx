import { Link, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import {
  selectCartItems,
  selectCartSubtotal,
  selectCartCount,
  updateQuantity,
  removeItem,
} from "./cartSlice";
import { formatBRL } from "@/utils/format";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { Minus, Plus, Trash2 } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function CartDrawer({ open, onOpenChange }: Props) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const items = useAppSelector(selectCartItems);
  const subtotal = useAppSelector(selectCartSubtotal);
  const count = useAppSelector(selectCartCount);

  const goCheckout = () => {
    onOpenChange(false);
    navigate("/checkout");
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
        <SheetHeader>
          <SheetTitle>
            Seu carrinho
            {count > 0 && (
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                · {count} {count === 1 ? "item" : "itens"}
              </span>
            )}
          </SheetTitle>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4">
          {items.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-muted-foreground">Seu carrinho está vazio.</p>
              <Button
                asChild
                variant="outline"
                className="mt-4"
                onClick={() => onOpenChange(false)}
              >
                <Link to="/loja">Ir para a loja</Link>
              </Button>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li
                  key={item.variantId}
                  className="flex gap-3 border-b pb-4"
                  data-testid={`cart-item-${item.variantId}`}
                >
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded bg-muted">
                    {item.image && (
                      <img
                        src={item.image}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium leading-tight">
                      {item.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {[item.size, item.color].filter(Boolean).join(" / ")}
                    </p>
                    <p className="mt-1 text-sm font-semibold">
                      {formatBRL(item.unitPrice)}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() =>
                          dispatch(
                            updateQuantity({
                              variantId: item.variantId,
                              quantity: item.quantity - 1,
                            }),
                          )
                        }
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-6 text-center text-sm">
                        {item.quantity}
                      </span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        disabled={item.quantity >= item.maxStock}
                        onClick={() =>
                          dispatch(
                            updateQuantity({
                              variantId: item.variantId,
                              quantity: item.quantity + 1,
                            }),
                          )
                        }
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="ml-auto h-7 w-7 text-muted-foreground"
                        onClick={() => dispatch(removeItem(item.variantId))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <SheetFooter className="border-t">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="text-lg font-semibold">
                {formatBRL(subtotal)}
              </span>
            </div>
            <p className="mb-3 px-1 text-xs text-muted-foreground">
              Frete calculado no checkout · retirada é sem custo.
            </p>
            <Button
              className="w-full"
              size="lg"
              onClick={goCheckout}
              data-testid="checkout-button"
            >
              Finalizar compra
            </Button>
            <Button
              variant="ghost"
              className="mt-2 w-full"
              onClick={() => onOpenChange(false)}
            >
              Continuar comprando
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
