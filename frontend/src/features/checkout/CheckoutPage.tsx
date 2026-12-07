import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import {
  selectCartItems,
  selectCartSubtotal,
  clearCart,
} from "../cart/cartSlice";
import {
  useCreateOrderMutation,
  useLazyGetShippingQuoteQuery,
} from "../account/ordersApi";
import { fetchAddressByCep, normalizeCep, isValidCep } from "./cep";
import {
  DELIVERY_METHOD_LABELS,
  PICKUP_NOTICE,
  type DeliveryMethod,
} from "../account/orders.types";
import { formatBRL } from "@/utils/format";
import { hasWhatsapp, buildWhatsappSupportLink } from "@/utils/whatsapp";
import PageLoader from "@/components/common/PageLoader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  Loader2,
  Truck,
  Store,
  CalendarClock,
  ShieldCheck,
  Clock,
  MessageCircle,
} from "lucide-react";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FormState = {
  name: string;
  email: string;
  phone: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
  notes: string;
};

export default function CheckoutPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const items = useAppSelector(selectCartItems);
  const subtotal = useAppSelector(selectCartSubtotal);
  const user = useAppSelector((s) => s.auth.user);
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const isLoadingAuth = useAppSelector((s) => s.auth.isLoading);

  const [createOrder, { isLoading }] = useCreateOrderMutation();
  const [fetchQuote] = useLazyGetShippingQuoteQuery();
  // Modalidade default: retirada (sem custo) — alinhada ao público regional,
  // que majoritariamente retira em mãos. Quem quer envio troca para "entrega".
  const [deliveryMethod, setDeliveryMethod] =
    useState<DeliveryMethod>("retirada");
  // Frete: calculado no servidor (Melhor Envio por CEP, fallback por UF).
  // null = ainda não cotado.
  const [shippingFee, setShippingFee] = useState<number | null>(null);
  // Detalhes da cotação dinâmica (transportadora/prazo), quando disponíveis.
  const [shippingInfo, setShippingInfo] = useState<{
    carrier: string | null;
    service: string | null;
    deliveryDays: number | null;
  } | null>(null);
  const [cepLoading, setCepLoading] = useState(false);
  const [errors, setErrors] = useState<
    Partial<Record<keyof FormState, string>>
  >({});

  const isPickup = deliveryMethod === "retirada";

  const [form, setForm] = useState<FormState>({
    name: user?.name ?? "",
    email: user?.email ?? "",
    phone: "",
    cep: "",
    street: "",
    number: "",
    complement: "",
    district: "",
    city: "",
    state: "",
    notes: "",
  });

  // Atualiza um campo e limpa o erro dele (feedback imediato ao corrigir).
  const set =
    (k: keyof FormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = e.target.value;
      setForm((f) => ({ ...f, [k]: value }));
      setErrors((prev) => (prev[k] ? { ...prev, [k]: undefined } : prev));
    };

  // Cota o frete (Melhor Envio por CEP; UF é fallback). Fonte da verdade é o
  // servidor. Sem CEP nem UF válidos → zera a cotação.
  const quoteForAddress = async (cep: string, uf: string) => {
    const normCep = normalizeCep(cep);
    const normUf = uf.trim().toUpperCase();
    const hasCep = normCep.length === 8;
    const hasUf = normUf.length === 2;
    if (!hasCep && !hasUf) {
      setShippingFee(null);
      setShippingInfo(null);
      return;
    }
    const qty = items.reduce((sum, i) => sum + i.quantity, 0);
    try {
      const quote = await fetchQuote({
        cep: hasCep ? normCep : undefined,
        uf: hasUf ? normUf : undefined,
        qty,
      }).unwrap();
      setShippingFee(quote.fee);
      setShippingInfo({
        carrier: quote.carrier,
        service: quote.service,
        deliveryDays: quote.deliveryDays,
      });
    } catch {
      // Cotação de exibição falhou: não trava o checkout — o servidor recalcula
      // o frete no submit (autoritativo). Mostramos "a confirmar".
      setShippingFee(null);
      setShippingInfo(null);
    }
  };

  // Busca o endereço por CEP (ViaCEP) e preenche os campos; depois cota o frete.
  const handleCepLookup = async (rawCep: string) => {
    if (!isValidCep(rawCep)) return;
    setCepLoading(true);
    try {
      const addr = await fetchAddressByCep(rawCep);
      if (!addr) {
        toast.error("CEP não encontrado.");
        return;
      }
      setForm((f) => ({
        ...f,
        cep: addr.cep,
        street: addr.street || f.street,
        district: addr.district || f.district,
        city: addr.city || f.city,
        state: addr.state || f.state,
      }));
      setErrors((prev) => ({
        ...prev,
        cep: undefined,
        street: undefined,
        district: undefined,
        city: undefined,
        state: undefined,
      }));
      await quoteForAddress(addr.cep, addr.state);
    } catch {
      toast.error("Não foi possível consultar o CEP.");
    } finally {
      setCepLoading(false);
    }
  };

  // Aguarda resolução da sessão antes de decidir o fluxo
  if (isLoadingAuth) {
    return <PageLoader />;
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-muted-foreground">Seu carrinho está vazio.</p>
        <Button asChild className="mt-4">
          <Link to="/loja">Ir para a loja</Link>
        </Button>
      </div>
    );
  }

  // Frete é autoritativo no servidor; aqui é só exibição. Retirada é sem custo.
  const effectiveShipping = isPickup ? 0 : (shippingFee ?? 0);
  const total = subtotal + effectiveShipping;
  const stateValid = form.state.trim().length === 2;
  // Frete por confirmar: entrega com UF válida mas sem cotação de exibição.
  const shippingPending = !isPickup && shippingFee === null && stateValid;

  const validate = (): Partial<Record<keyof FormState, string>> => {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (!form.name.trim()) e.name = "Informe seu nome.";
    if (!form.email.trim()) e.email = "Informe seu e-mail.";
    else if (!EMAIL_RE.test(form.email.trim())) e.email = "E-mail inválido.";
    if (!isPickup) {
      if (!form.cep.trim()) e.cep = "Informe o CEP.";
      if (!form.street.trim()) e.street = "Informe o logradouro.";
      if (!form.number.trim()) e.number = "Informe o número.";
      if (!form.district.trim()) e.district = "Informe o bairro.";
      if (!form.city.trim()) e.city = "Informe a cidade.";
      if (!form.state.trim()) e.state = "Informe a UF.";
      else if (form.state.trim().length !== 2)
        e.state = "UF deve ter 2 letras (ex.: RS).";
    }
    return e;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate();
    if (Object.keys(found).length > 0) {
      setErrors(found);
      // Foca o primeiro campo inválido (ordem do FormState).
      const order: Array<keyof FormState> = [
        "name",
        "email",
        "cep",
        "street",
        "number",
        "district",
        "city",
        "state",
      ];
      const first = order.find((k) => found[k]);
      if (first) document.getElementById(`co-${first}`)?.focus();
      return;
    }
    setErrors({});

    try {
      const order = await createOrder({
        items: items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
        })),
        customer: {
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || undefined,
        },
        deliveryMethod,
        // Endereço só na entrega; na retirada é omitido (servidor grava null, frete 0).
        shippingAddress: isPickup
          ? undefined
          : {
              cep: form.cep.trim(),
              street: form.street.trim(),
              number: form.number.trim(),
              complement: form.complement.trim() || undefined,
              district: form.district.trim(),
              city: form.city.trim(),
              state: form.state.trim().toUpperCase(),
            },
        // shippingFee não é enviado: o servidor calcula pelo UF (fonte da verdade).
        notes: form.notes.trim() || undefined,
      }).unwrap();
      dispatch(clearCart());
      if (order.accessToken) {
        // Convidado: página pública persistente com o PIX (reabrível pelo link).
        navigate(`/pedido/${order.accessToken}`);
      } else {
        // Usuário logado (sem token): detalhe do pedido, que já mostra o PIX pendente.
        navigate(`/conta/pedidos/${order.id}`);
      }
    } catch (err) {
      const e = err as { data?: { error?: string } };
      toast.error(e?.data?.error ?? "Erro ao criar pedido.");
    }
  };

  const shippingDisplay = isPickup ? (
    "Grátis"
  ) : shippingFee !== null ? (
    formatBRL(shippingFee)
  ) : stateValid ? (
    <span className="text-muted-foreground">a confirmar</span>
  ) : (
    <span className="text-muted-foreground">informe o CEP</span>
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-28 md:pb-8">
      <h1 className="mb-2 text-2xl font-bold tracking-tight">
        Finalizar compra
      </h1>
      {!isAuthenticated && (
        <p className="mb-6 text-sm text-muted-foreground">
          Comprando como convidada — você recebe um link para acompanhar o
          pedido e o PIX.{" "}
          <Link
            to="/login"
            state={{ from: "/checkout" }}
            className="font-medium text-primary underline-offset-4 hover:underline"
            data-testid="checkout-login"
          >
            Já tem conta? Entrar
          </Link>
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid gap-8 md:grid-cols-[1fr_320px]"
      >
        {/* Dados */}
        <div className="space-y-6">
          <div className="mx-auto mb-8">
            <img
              src="/instrucoes-checkout.jpeg"
              alt="Luana Rohr"
              className="h-full w-full object-cover"
              loading="lazy"
            />
          </div>
          <fieldset className="space-y-4 rounded-xl border p-5">
            <legend className="px-1 text-sm font-semibold">Seus dados</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                id="co-name"
                label="Nome"
                required
                autoComplete="name"
                value={form.name}
                onChange={set("name")}
                error={errors.name}
              />
              <TextField
                id="co-email"
                label="E-mail"
                required
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={set("email")}
                error={errors.email}
              />
              <TextField
                id="co-phone"
                label="Telefone / WhatsApp (recomendado)"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={set("phone")}
                hint="Usamos para combinar a retirada ou a entrega."
                className="sm:col-span-2"
              />
            </div>
          </fieldset>

          <fieldset className="space-y-3 rounded-xl border p-5">
            <legend className="px-1 text-sm font-semibold">
              Modalidade de entrega
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <DeliveryOption
                selected={isPickup}
                onClick={() => setDeliveryMethod("retirada")}
                icon={<Store className="h-5 w-5" />}
                title={DELIVERY_METHOD_LABELS.retirada}
                subtitle="Combine data e horário"
                testid="delivery-retirada"
              />
              <DeliveryOption
                selected={deliveryMethod === "entrega"}
                onClick={() => setDeliveryMethod("entrega")}
                icon={<Truck className="h-5 w-5" />}
                title={DELIVERY_METHOD_LABELS.entrega}
                subtitle="Frete calculado pelo CEP"
                testid="delivery-entrega"
              />
            </div>
            {isPickup && (
              <div
                className="flex gap-2 rounded-md bg-accent/40 p-3 text-xs text-muted-foreground"
                data-testid="pickup-notice"
              >
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                <span>{PICKUP_NOTICE}</span>
              </div>
            )}
          </fieldset>

          {!isPickup && (
            <fieldset className="space-y-4 rounded-xl border p-5">
              <legend className="px-1 text-sm font-semibold">
                Endereço de entrega
              </legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="co-cep" label="CEP" required error={errors.cep}>
                  <div className="relative">
                    <Input
                      id="co-cep"
                      value={form.cep}
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="00000-000"
                      aria-invalid={errors.cep ? true : undefined}
                      aria-describedby={errors.cep ? "co-cep-error" : undefined}
                      onChange={(e) => {
                        const cep = normalizeCep(e.target.value);
                        setForm((f) => ({ ...f, cep }));
                        setErrors((prev) =>
                          prev.cep ? { ...prev, cep: undefined } : prev,
                        );
                        if (cep.length === 8) handleCepLookup(cep);
                      }}
                      onBlur={(e) => handleCepLookup(e.target.value)}
                      data-testid="co-cep"
                    />
                    {cepLoading && (
                      <Loader2
                        className="absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground"
                        data-testid="cep-loading"
                      />
                    )}
                  </div>
                </Field>
                <TextField
                  id="co-street"
                  label="Rua / Logradouro"
                  required
                  autoComplete="address-line1"
                  value={form.street}
                  onChange={set("street")}
                  error={errors.street}
                />
                <TextField
                  id="co-number"
                  label="Número"
                  required
                  inputMode="numeric"
                  autoComplete="address-line2"
                  value={form.number}
                  onChange={set("number")}
                  error={errors.number}
                />
                <TextField
                  id="co-complement"
                  label="Complemento"
                  value={form.complement}
                  onChange={set("complement")}
                />
                <TextField
                  id="co-district"
                  label="Bairro"
                  required
                  autoComplete="address-level3"
                  value={form.district}
                  onChange={set("district")}
                  error={errors.district}
                />
                <TextField
                  id="co-city"
                  label="Cidade"
                  required
                  autoComplete="address-level2"
                  value={form.city}
                  onChange={set("city")}
                  error={errors.city}
                />
                <Field id="co-state" label="UF" required error={errors.state}>
                  <Input
                    id="co-state"
                    maxLength={2}
                    autoComplete="address-level1"
                    value={form.state}
                    aria-invalid={errors.state ? true : undefined}
                    aria-describedby={
                      errors.state ? "co-state-error" : undefined
                    }
                    onChange={(e) => {
                      const state = e.target.value.toUpperCase();
                      setForm((f) => ({ ...f, state }));
                      setErrors((prev) =>
                        prev.state ? { ...prev, state: undefined } : prev,
                      );
                    }}
                    onBlur={(e) => quoteForAddress(form.cep, e.target.value)}
                    data-testid="co-state"
                  />
                </Field>
              </div>
            </fieldset>
          )}

          <fieldset className="space-y-2 rounded-xl border p-5">
            <legend className="px-1 text-sm font-semibold">Observações</legend>
            <Textarea
              rows={2}
              value={form.notes}
              onChange={set("notes")}
              placeholder="Opcional"
            />
          </fieldset>
        </div>

        {/* Resumo */}
        <aside className="h-fit rounded-xl border p-5 md:sticky md:top-20">
          <h2 className="mb-4 font-semibold">Resumo do pedido</h2>
          <ul className="space-y-3">
            {items.map((i) => (
              <li key={i.variantId} className="flex items-center gap-3 text-sm">
                <div className="h-12 w-10 shrink-0 overflow-hidden rounded bg-muted">
                  {i.image && (
                    <img
                      src={i.image}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <span className="min-w-0 flex-1 text-muted-foreground">
                  {i.quantity}× {i.name}
                  {[i.size, i.color].filter(Boolean).length > 0 && (
                    <span className="block text-xs">
                      {[i.size, i.color].filter(Boolean).join(" / ")}
                    </span>
                  )}
                </span>
                <span className="shrink-0">
                  {formatBRL(i.unitPrice * i.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-1 border-t pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatBRL(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {isPickup ? "Retirada" : "Frete"}
              </span>
              <span data-testid="shipping-fee">{shippingDisplay}</span>
            </div>
            {!isPickup && shippingFee !== null && shippingInfo?.carrier && (
              <p
                className="text-xs text-muted-foreground"
                data-testid="shipping-carrier"
              >
                {[shippingInfo.carrier, shippingInfo.service]
                  .filter(Boolean)
                  .join(" ")}
                {shippingInfo.deliveryDays != null &&
                  ` · ${shippingInfo.deliveryDays} dia(s) úteis`}
              </p>
            )}
            <div className="flex justify-between pt-2 text-base font-semibold">
              <span>Total</span>
              <span>{formatBRL(total)}</span>
            </div>
            {shippingPending && (
              <p className="pt-1 text-xs text-muted-foreground">
                O frete é somado ao total e já entra no valor do PIX.
              </p>
            )}
          </div>
          <Button
            type="submit"
            className="mt-5 hidden w-full md:inline-flex"
            size="lg"
            disabled={isLoading}
            data-testid="place-order"
          >
            {isLoading ? "Gerando PIX..." : "Gerar PIX e finalizar"}
          </Button>

          <TrustBlock />
        </aside>

        {/* Barra fixa (mobile): total + CTA sempre visíveis durante o preenchimento */}
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 p-3 backdrop-blur md:hidden">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-1">
            <div className="text-sm">
              <span className="text-muted-foreground">Total</span>
              <span className="ml-2 font-semibold">{formatBRL(total)}</span>
            </div>
            <Button
              type="submit"
              size="lg"
              disabled={isLoading}
              data-testid="place-order-mobile"
            >
              {isLoading ? "Gerando..." : "Gerar PIX"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

function TrustBlock() {
  return (
    <div className="mt-4 space-y-1.5 border-t pt-4 text-xs text-muted-foreground">
      <p className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 shrink-0 text-foreground" />
        Pagamento por PIX — sem cartão, direto no app do seu banco.
      </p>
      <p className="flex items-center gap-2">
        <Clock className="h-4 w-4 shrink-0 text-foreground" />
        Confirmamos o pagamento em até 24h.
      </p>
      {hasWhatsapp && (
        <p className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 shrink-0 text-foreground" />
          Dúvidas?{" "}
          <a
            href={buildWhatsappSupportLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Fale no WhatsApp
          </a>
        </p>
      )}
    </div>
  );
}

function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">
        {label}
        {required && (
          <span aria-hidden className="text-destructive">
            {" "}
            *
          </span>
        )}
      </Label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-[11px] text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function TextField({
  id,
  label,
  required,
  error,
  hint,
  className,
  ...inputProps
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="text-xs">
        {label}
        {required && (
          <span aria-hidden className="text-destructive">
            {" "}
            *
          </span>
        )}
      </Label>
      <Input
        id={id}
        data-testid={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          error ? `${id}-error` : hint ? `${id}-hint` : undefined
        }
        {...inputProps}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-[11px] text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function DeliveryOption({
  selected,
  onClick,
  icon,
  title,
  subtitle,
  testid,
}: {
  selected: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  testid: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      data-testid={testid}
      className={cn(
        "flex items-center gap-3 rounded-lg border p-3 text-left transition-colors",
        selected
          ? "border-primary bg-primary/5 ring-1 ring-primary"
          : "hover:bg-accent/40",
      )}
    >
      <span
        className={cn(
          "shrink-0",
          selected ? "text-primary" : "text-muted-foreground",
        )}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{subtitle}</span>
      </span>
    </button>
  );
}
