// scripts/seed-shipping-fallback.ts
// Importa a tabela de FALLBACK de frete (contingência offline da Melhor Envio)
// a partir de scripts/data/shipping-fallback-rates.json para a tabela
// shipping_fallback_rates. Idempotente: zera a tabela e reinsere.
//
// Para atualizar: gere uma nova tabela na área dev da Melhor Envio, converta
// para o JSON (mesmo formato) e rode `tsx scripts/seed-shipping-fallback.ts`.
import 'dotenv/config';

import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from '../src/shared/db/schema';
import { shippingFallbackRates, type InsertShippingFallbackRate } from '../src/shared/db/schema';

interface RatesFile {
  originCep: string;
  service: string;
  count: number;
  // [cepStart, cepEnd, weightMinG, weightMaxG, price, deliveryMinDays, deliveryMaxDays]
  rates: [number, number, number, number, number, number, number][];
}

const connectionString = process.env.DATABASE_URL!;
const client = postgres(connectionString, {
  ssl: connectionString.includes('localhost') ? false : 'require',
});
const db = drizzle(client, { schema });

const CHUNK = 1000;

async function seed() {
  const path = new URL('./data/shipping-fallback-rates.json', import.meta.url);
  const data = JSON.parse(readFileSync(path, 'utf-8')) as RatesFile;
  console.log(
    `📦 Importando fallback de frete: ${data.rates.length} tarifas (origem ${data.originCep}, serviço ${data.service})`
  );

  const rows: InsertShippingFallbackRate[] = data.rates.map(
    ([cepStart, cepEnd, weightMinG, weightMaxG, price, dMin, dMax]) => ({
      originCep: data.originCep,
      cepStart,
      cepEnd,
      weightMinG,
      weightMaxG,
      price,
      deliveryMinDays: dMin,
      deliveryMaxDays: dMax,
      service: data.service,
    })
  );

  await db.delete(shippingFallbackRates);
  for (let i = 0; i < rows.length; i += CHUNK) {
    await db.insert(shippingFallbackRates).values(rows.slice(i, i + CHUNK));
  }

  console.log(`✅ ${rows.length} tarifas de fallback importadas.`);
  await client.end();
}

seed().catch(async (err) => {
  console.error('❌ Falha ao importar fallback de frete:', err);
  await client.end();
  process.exit(1);
});
