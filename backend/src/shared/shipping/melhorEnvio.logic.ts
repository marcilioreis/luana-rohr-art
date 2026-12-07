// src/shared/shipping/melhorEnvio.logic.ts
// Lógica PURA da cotação Melhor Envio (sem rede, sem Redis) — testável isolada.
// A camada com fetch/cache/env fica em melhorEnvio.ts.

export interface MelhorEnvioQuote {
  fee: number;
  carrier: string; // ex.: "Correios"
  service: string; // ex.: "PAC" / "SEDEX"
  deliveryDays: number | null;
}

// Forma de cada item do array retornado por /shipment/calculate.
export interface CalcService {
  id?: number;
  name?: string;
  price?: string | number;
  custom_price?: string | number;
  delivery_time?: number;
  company?: { name?: string };
  error?: string;
}

/**
 * Escolhe a opção MAIS BARATA válida da resposta do /shipment/calculate.
 * Ignora serviços com `error` ou sem preço numérico positivo. Retorna null se
 * a entrada não for um array ou nenhuma opção for válida.
 */
export function pickCheapest(services: unknown): MelhorEnvioQuote | null {
  if (!Array.isArray(services)) return null;
  let best: MelhorEnvioQuote | null = null;
  for (const svc of services as CalcService[]) {
    if (!svc || svc.error) continue;
    const price = Number(svc.custom_price ?? svc.price);
    if (!Number.isFinite(price) || price <= 0) continue;
    if (!best || price < best.fee) {
      best = {
        fee: Number(price.toFixed(2)),
        carrier: svc.company?.name ?? '',
        service: svc.name ?? '',
        deliveryDays: typeof svc.delivery_time === 'number' ? svc.delivery_time : null,
      };
    }
  }
  return best;
}

export interface PackageDims {
  itemWeightKg: number;
  widthCm: number;
  heightCm: number;
  lengthCm: number;
}

/**
 * Monta o array `products` do payload a partir da quantidade de peças. Pacote
 * único: a altura cresce com a quantidade (peças empilhadas).
 */
export function buildProducts(quantity: number, insuranceValue: number, dims: PackageDims) {
  const qty = Math.max(1, Math.floor(quantity));
  return [
    {
      id: '1',
      width: dims.widthCm,
      height: Math.max(dims.heightCm, dims.heightCm * qty),
      length: dims.lengthCm,
      weight: Number((dims.itemWeightKg * qty).toFixed(2)),
      insurance_value: Number(Math.max(0, insuranceValue).toFixed(2)),
      quantity: 1,
    },
  ];
}
