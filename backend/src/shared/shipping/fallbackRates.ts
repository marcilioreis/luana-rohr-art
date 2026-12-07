// src/shared/shipping/fallbackRates.ts
// Consulta a tabela de FALLBACK de frete (contingência offline da Melhor Envio).
// Usada só quando a cotação dinâmica (API) falha. Lookup por faixa de CEP de
// destino + faixa de peso; se houver mais de um serviço, pega o mais barato.
import { and, asc, lte, gte } from 'drizzle-orm';
import { db } from '../db/index.js';
import { shippingFallbackRates } from '../db/schema/shipping.js';

export interface FallbackRate {
  price: number;
  deliveryMinDays: number | null;
  deliveryMaxDays: number | null;
  service: string;
}

/**
 * Busca a tarifa de fallback para o CEP de destino (inteiro) e o peso (gramas).
 * Retorna null se não houver cobertura (o caller cai na tabela regional por UF).
 * Nunca lança: falha de banco → null.
 */
export async function lookupFallbackRate(
  cepInt: number,
  weightG: number
): Promise<FallbackRate | null> {
  try {
    const [row] = await db
      .select({
        price: shippingFallbackRates.price,
        deliveryMinDays: shippingFallbackRates.deliveryMinDays,
        deliveryMaxDays: shippingFallbackRates.deliveryMaxDays,
        service: shippingFallbackRates.service,
      })
      .from(shippingFallbackRates)
      .where(
        and(
          lte(shippingFallbackRates.cepStart, cepInt),
          gte(shippingFallbackRates.cepEnd, cepInt),
          lte(shippingFallbackRates.weightMinG, weightG),
          gte(shippingFallbackRates.weightMaxG, weightG)
        )
      )
      .orderBy(asc(shippingFallbackRates.price))
      .limit(1);
    return row ?? null;
  } catch (err) {
    console.warn('Lookup de fallback de frete falhou:', (err as Error).message);
    return null;
  }
}
