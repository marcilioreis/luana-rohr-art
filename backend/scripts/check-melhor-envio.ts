// scripts/check-melhor-envio.ts
// Diagnóstico da integração Melhor Envio: faz UMA cotação crua (sem cache e sem
// o fallback silencioso) e imprime config, status HTTP e o CORPO COMPLETO da
// resposta — onde a API devolve a causa real de falha em produção.
//
// Uso:
//   tsx scripts/check-melhor-envio.ts [CEP_DESTINO]
// Rode com o MESMO ambiente do servidor (ex.: no Shell do Render em produção,
// ou localmente com as mesmas variáveis) para reproduzir o que o backend vê.
import 'dotenv/config';
import { pickCheapest, buildProducts } from '../src/shared/shipping/melhorEnvio.logic.js';

const BASE_URL = process.env.MELHOR_ENVIO_BASE_URL || 'https://sandbox.melhorenvio.com.br';
const TOKEN = process.env.MELHOR_ENVIO_TOKEN;
const ORIGIN_CEP = (process.env.MELHOR_ENVIO_ORIGIN_CEP || '').replace(/\D/g, '');
const CONTACT_EMAIL = process.env.MELHOR_ENVIO_CONTACT_EMAIL || '';
const APP_NAME = process.env.MELHOR_ENVIO_APP_NAME || 'Luana Rohr Art';
const ITEM_WEIGHT_KG = Number(process.env.MELHOR_ENVIO_ITEM_WEIGHT_KG || '0.3');

const destCep = (process.argv[2] || '01310100').replace(/\D/g, '');

function tokenFingerprint(t?: string): string {
  if (!t) return 'AUSENTE';
  return `${t.length} chars, começa com "${t.slice(0, 4)}…", termina com "…${t.slice(-4)}"`;
}

async function main() {
  console.info('— Config —');
  console.info('base URL        :', BASE_URL);
  console.info('token           :', tokenFingerprint(TOKEN));
  console.info('CEP origem      :', ORIGIN_CEP || 'AUSENTE');
  console.info('contato (UA)    :', CONTACT_EMAIL || 'AUSENTE');
  console.info('CEP destino     :', destCep);
  console.info('');

  if (!TOKEN || ORIGIN_CEP.length !== 8) {
    console.error('❌ Faltam MELHOR_ENVIO_TOKEN e/ou MELHOR_ENVIO_ORIGIN_CEP (8 dígitos).');
    process.exit(1);
  }

  const body = {
    from: { postal_code: ORIGIN_CEP },
    to: { postal_code: destCep },
    products: buildProducts(1, 0, {
      itemWeightKg: ITEM_WEIGHT_KG,
      widthCm: 20,
      heightCm: 4,
      lengthCm: 30,
    }),
    options: { receipt: false, own_hand: false },
  };

  const url = `${BASE_URL}/api/v2/me/shipment/calculate`;
  console.info('POST', url);
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${TOKEN}`,
      'User-Agent': CONTACT_EMAIL ? `${APP_NAME} (${CONTACT_EMAIL})` : APP_NAME,
    },
    body: JSON.stringify(body),
  });

  const text = await res.text();
  console.info('HTTP status     :', res.status, res.statusText);
  console.info('— Corpo da resposta —');
  console.info(text.slice(0, 4000));
  console.info('');

  try {
    const best = pickCheapest(JSON.parse(text));
    console.info('— Opção mais barata (o que o backend usaria) —');
    console.info(best ?? 'nenhuma opção válida (ex.: todos os serviços com erro)');
  } catch {
    console.info('(corpo não é JSON — veja o status/corpo acima)');
  }
}

main().catch((err) => {
  console.error('❌ Erro na requisição:', (err as Error).message);
  process.exit(1);
});
