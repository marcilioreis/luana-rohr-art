import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBRL } from "@/utils/format";
import { useLazyGetShippingQuoteQuery } from "../account/ordersApi";
import { fetchAddressByCep, normalizeCep, isValidCep } from "../checkout/cep";

// Simulador de frete simplificado da PDP: o cliente informa o CEP e vê uma
// ESTIMATIVA de valor e prazo (qty 1). O valor definitivo é sempre recalculado
// no checkout (server-authoritative). Reusa o endpoint /orders/shipping-quote
// e os helpers de CEP do checkout. Renderizado como conteúdo da aba "Calcular
// frete" em DeliveryOptions (opção secundária à retirada em mãos).

interface Result {
  fee: number;
  service: string | null;
  deliveryDays: number | null;
  city: string;
  uf: string;
}

// Máscara leve de exibição: 00000-000.
const maskCep = (raw: string): string => {
  const d = normalizeCep(raw);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

export default function ShippingSimulator() {
  const [cep, setCep] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [fetchQuote] = useLazyGetShippingQuoteQuery();

  const calcular = async () => {
    if (!isValidCep(cep)) {
      setError("Informe um CEP válido (8 dígitos).");
      setResult(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const normCep = normalizeCep(cep);
      // ViaCEP valida o CEP e dá cidade/UF (UF melhora o fallback do servidor).
      const addr = await fetchAddressByCep(normCep);
      if (!addr) {
        setError("CEP não encontrado.");
        setResult(null);
        return;
      }
      const quote = await fetchQuote({
        cep: normCep,
        uf: addr.state,
        qty: 1,
      }).unwrap();
      setResult({
        fee: quote.fee,
        service: quote.service,
        deliveryDays: quote.deliveryDays,
        city: addr.city,
        uf: addr.state,
      });
    } catch {
      setError("Não foi possível calcular o frete agora. Tente novamente.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="flex gap-2">
        <Input
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="00000-000"
          maxLength={9}
          value={maskCep(cep)}
          onChange={(e) => {
            setCep(normalizeCep(e.target.value));
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") calcular();
          }}
          aria-label="CEP de entrega"
          data-testid="pdp-cep"
        />
        <Button
          type="button"
          variant="outline"
          onClick={calcular}
          disabled={loading}
          data-testid="pdp-calc-frete"
        >
          {loading ? "Calculando…" : "Calcular"}
        </Button>
      </div>

      {error && (
        <p
          className="mt-2 text-xs text-destructive"
          data-testid="pdp-frete-erro"
        >
          {error}
        </p>
      )}

      {result && (
        <div className="mt-3 text-sm" data-testid="pdp-frete-result">
          <p className="text-muted-foreground">
            Entrega para {result.city}/{result.uf}
          </p>
          <p className="mt-0.5">
            <span className="font-semibold">{formatBRL(result.fee)}</span>
            {result.service ? ` · ${result.service}` : ""}
            {result.deliveryDays != null &&
              ` · até ${result.deliveryDays} dia(s) úteis`}
          </p>
        </div>
      )}

      <p className="mt-3 text-xs text-muted-foreground">
        Estimativa — o valor final é confirmado no checkout.
      </p>
    </div>
  );
}
