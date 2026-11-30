// src/shared/email/order-confirmation.ts
//
// E-mail de confirmação de pedido (best-effort, disparado após o checkout).
// Inclui o PIX "copia e cola", o resumo e — para convidado — o LINK DE RASTREIO
// (a única forma de o convidado reabrir o pedido e o PIX depois).
import nodemailer from 'nodemailer';
import { createTransport } from './transport.js';
import type { OrderEnriched } from '../db/schema/views.types.js';

// Memoiza o transporte (em dev, evita criar uma conta Ethereal a cada envio).
let transportPromise: ReturnType<typeof createTransport> | null = null;
const getTransport = () => (transportPromise ??= createTransport());

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

type OrderForEmail = OrderEnriched & { accessToken?: string | null };

// Monta a URL para o cliente acompanhar o pedido: convidado usa o token público;
// usuário logado vai para "meus pedidos".
const buildTrackUrl = (order: OrderForEmail): string => {
  const base = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
  return order.accessToken
    ? `${base}/pedido/${order.accessToken}`
    : `${base}/conta/pedidos/${order.id}`;
};

/**
 * Envia a confirmação do pedido. Nunca lança: falha de e-mail não pode quebrar
 * o checkout (o chamador já respondeu ao cliente). Em dev loga a prévia Ethereal.
 */
export const sendOrderConfirmationEmail = async (order: OrderForEmail): Promise<void> => {
  try {
    const transport = await getTransport();
    const trackUrl = buildTrackUrl(order);

    const itemsRows = order.items
      .map(
        (it) =>
          `<tr><td style="padding:4px 0">${it.quantity}× ${it.productName}${
            it.variantLabel ? ` <span style="color:#888">(${it.variantLabel})</span>` : ''
          }</td><td style="padding:4px 0;text-align:right">${brl(it.lineTotal)}</td></tr>`
      )
      .join('');

    const itemsText = order.items
      .map(
        (it) =>
          `- ${it.quantity}x ${it.productName}${
            it.variantLabel ? ` (${it.variantLabel})` : ''
          }: ${brl(it.lineTotal)}`
      )
      .join('\n');

    const html = `
      <div style="font-family:system-ui,Arial,sans-serif;max-width:560px;margin:0 auto;color:#222">
        <h2 style="margin:0 0 4px">Pedido ${order.orderNumber} recebido!</h2>
        <p style="margin:0 0 16px;color:#555">Olá, ${order.customerName}. Recebemos seu pedido — ele está <strong>aguardando pagamento</strong> via PIX.</p>

        <table style="width:100%;border-collapse:collapse;font-size:14px">${itemsRows}
          <tr><td style="border-top:1px solid #eee;padding-top:8px;color:#555">Total</td>
              <td style="border-top:1px solid #eee;padding-top:8px;text-align:right;font-weight:600">${brl(
                order.total
              )}</td></tr>
        </table>

        <h3 style="margin:20px 0 6px">Pague ${brl(order.total)} via PIX (copia e cola)</h3>
        <p style="word-break:break-all;background:#f5f5f5;border-radius:8px;padding:10px;font-size:12px;font-family:monospace">${
          order.pixPayload ?? ''
        }</p>

        <p style="margin:16px 0">
          <a href="${trackUrl}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px">Acompanhar meu pedido</a>
        </p>
        <p style="color:#555;font-size:13px">${
          order.accessToken
            ? 'Guarde este link — é por ele que você reabre o pedido e o PIX quando quiser.'
            : 'Acompanhe o pedido pela sua conta.'
        }</p>
        <p style="color:#555;font-size:13px">Confirmamos o pagamento em até <strong>24h</strong> e avisamos por e-mail.</p>
      </div>`;

    const text = [
      `Pedido ${order.orderNumber} recebido!`,
      `Olá, ${order.customerName}. Seu pedido está aguardando pagamento via PIX.`,
      '',
      itemsText,
      `Total: ${brl(order.total)}`,
      '',
      `PIX copia e cola:`,
      order.pixPayload ?? '',
      '',
      `Acompanhar meu pedido: ${trackUrl}`,
      order.accessToken ? 'Guarde este link para reabrir o pedido e o PIX.' : '',
      'Confirmamos o pagamento em até 24h e avisamos por e-mail.',
    ].join('\n');

    const info = await transport.sendMail({
      from: process.env.SMTP_FROM || 'no-reply@luanarohr.art',
      to: order.customerEmail,
      subject: `Pedido ${order.orderNumber} — aguardando pagamento (PIX)`,
      text,
      html,
    });

    if (process.env.NODE_ENV !== 'production') {
      const preview = nodemailer.getTestMessageUrl(info);
      if (preview) console.info('📧 Prévia do e-mail de confirmação:', preview);
    }
  } catch (error) {
    console.error('Falha ao enviar e-mail de confirmação do pedido:', error);
  }
};
