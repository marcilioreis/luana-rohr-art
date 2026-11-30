# Jornada de compra — diagnóstico e redesenho (carrinho → PIX)

> **Status (2026-11-30):** **Redesenho concluído** — Atos 1, 2 e 3 implementados (`adab9ba`,
> `a7d0020`, `b8b33ef`). Registra o diagnóstico de conversão da jornada, as decisões de redesenho e
> o histórico de execução por atos. Complementa o `HANDOVER.md` (estado do projeto) e o `CLAUDE.md`
> (arquitetura). Escopo: **do carrinho ao PIX** — `CartDrawer` → `CheckoutPage` → `PixPayment`.

---

## 1. Contexto de negócio (define as prioridades)

- **Divulgação por Instagram**, capacidade **regional** — Lajeado / Vale do Taquari (RS).
- **Retirada em mãos com a artista é o caminho dominante** neste estágio; frete por Correios será
  **pouco usado** no início. → a modalidade **retirada** deve ter peso visual igual ou maior que a
  entrega; o "beco do frete" (ver §3) é menos crítico do que parecia, mas vale destravar mesmo assim.
- **WhatsApp é o eixo de coordenação** (combinar data/horário de retirada, tirar dúvidas). → o
  **telefone passa a ser recomendado**, com o porquê explícito, em vez de opcional silencioso.
- **Pagamento = PIX manual, sem gateway.** Promessa honesta de confirmação: **em até 24 horas**.
- **Sem política de frete grátis** além da própria retirada (sem custo). → **não** prometer "frete
  grátis acima de R$ X" no carrinho; o grátis é a retirada.
- **Público/dispositivo:** declarado "equilibrado" (mobile + desktop), mas na prática o funil do
  Instagram puxa **mobile**. Mobile não pode ser sacrificado.

## 2. Decisões de redesenho já tomadas

| Decisão | Escolha |
|---|---|
| Modelo de layout | **Página única refinada** (sem stepper; formulário é curto) |
| Portão de login/convidado | **Guest-first** com "já tem conta? entrar" inline (remove o muro) |
| Escopo da jornada | **Do carrinho ao PIX** (os três atos) |
| Confirmação do PIX | Promessa de **24h**; tela de PIX faz polling e vira "confirmado" sozinha |
| Telefone | **Recomendado**, com justificativa (coordenação por WhatsApp) |
| Frete grátis | Não há (exceto retirada) |

## 3. Insight-chave: o "beco do frete" é um artefato de UI

No checkout atual, o botão finalizar fica `disabled` até a **cotação de exibição** do frete
(`shippingFee`) existir (`CheckoutPage.tsx` — `canSubmit = isPickup || shippingFee !== null`). Mas o
**servidor recalcula o frete pela UF de forma autoritativa no submit** (`shared/shipping`), ignorando
o valor do cliente. Ou seja: se a cotação de exibição falhar (ViaCEP fora do ar, UF de borda), a
compradora fica **travada sem motivo real** — o servidor computaria o frete de qualquer forma.

**Direção:** degradar com elegância — se a UF estiver preenchida mas a cotação de exibição falhar,
mostrar "Frete: a confirmar" e **permitir finalizar** (o servidor computa; o valor final aparece no
pedido/PIX). Mantém a transparência quando a cotação funciona, sem criar um beco quando ela falha.

## 4. Diagnóstico de conversão — estado atual

### Ato 1 — Carrinho (`features/cart/CartDrawer.tsx`)
Competente: miniatura, stepper de quantidade com trava de estoque (`maxStock`), subtotal + CTA.
Lacunas: sem contagem de itens no título, sem "continuar comprando", sem sinalizar que o frete é
calculado no checkout (surpresa), empty-state sem CTA de volta à loja.

### Ato 2 — Checkout (`features/checkout/CheckoutPage.tsx`) — ~80% do ganho
1. **Validação tudo-ou-nada por toast** — um único `"Preencha todos os campos obrigatórios"`
   (linhas ~192-197); não diz *qual* campo, sem `aria-invalid`, sem validação de e-mail no cliente.
2. **Beco do frete** (ver §3) — CTA travado sem recuperação quando a cotação falha.
3. **Muro de escolha** login vs convidado antes do formulário (linhas ~135-169).
4. **No mobile o resumo + total + CTA caem no fim** — o grid colapsa e o `aside` vai pra baixo; a
   pessoa preenche sem ver total nem botão.
5. **Faltam autofill/a11y baratos** — sem `autoComplete`, sem `type="tel"`, `<Label>` não amarrado
   ao input por `htmlFor/id`.
6. **Sem sinais de confiança** junto ao clique de pagar (PIX manual sem gateway).
7. **Resumo sem miniatura** da peça (loja de arte).

### Ato 3 — PIX (`features/checkout/PixPayment.tsx`)
Já bom: QR + copia-e-cola + passo-a-passo + link de rastreio pro convidado. Lacunas:
- **Limbo pós-pagamento** — a tela não acompanha o status; depois de pagar, nenhum feedback ao vivo.
- **Sem expectativa de prazo** ("confirmamos em até 24h").
- **Recuperação do pedido de convidado** depende só do link exibido (não encontrado no e-mail de
  confirmação — verificar `shared/email`).

## 5. Proposta de redesenho por ato

### Ato 1 — Carrinho
- Contagem de itens no título ("Seu carrinho · 3 itens").
- "Continuar comprando" + empty-state com CTA pra `/loja`.
- Linha informativa: "Frete calculado no checkout · retirada sem custo" (sem prometer grátis).
- Realçar que **retirada com a artista é sem custo** já aqui (alinha com o público regional).

### Ato 2 — Checkout (página única)
- **Validação inline por campo**: mensagem sob o campo, `aria-invalid`, foco no primeiro inválido,
  e-mail validado no cliente. Substitui o toast genérico.
- **Guest-first**: formulário direto; link discreto "já tem conta? entrar" no topo. Prefill quando
  logada.
- **Retirada com peso visual** igual/maior que entrega (público local). Avaliar **default = retirada**
  (decisão aberta — ver §7).
- **Degradação graciosa do frete** (ver §3): "a confirmar" + permite finalizar.
- **Sticky mobile**: barra inferior fixa com Total + "Gerar PIX" sempre visível.
- **Autofill/a11y**: `autoComplete` (name/email/postal-code/address-line/tel), `type="tel"`,
  `<Label htmlFor>` amarrado, `inputMode` já presente no CEP.
- **Telefone recomendado** com microcópia: "usamos pra combinar a retirada/entrega pelo WhatsApp".
- **Miniaturas no resumo** da peça.
- **Bloco de confiança** junto ao CTA: "Pagamento por PIX, sem cartão", quem recebe, "confirmamos em
  até 24h", contato/WhatsApp.

### Ato 3 — PIX
- **Polling do status** do pedido (RTK Query `pollingInterval`): quando o admin confirmar, a tela
  vira **"Pagamento confirmado ✓"** sozinha.
- **Expectativa de prazo**: "Costumamos confirmar em até 24h. Você será avisada por e-mail."
- **E-mail de confirmação** (⚠️ não existia — só havia e-mail de reset de senha): criado do zero em
  `shared/email/order-confirmation.ts`, com PIX + resumo + **link de rastreio do convidado**.

## 6. Acessibilidade e mobile (transversais)
- `prefers-reduced-motion` respeitado na camada de efeitos (há regra em `index.css` — reconferir
  `CursorGlow`/`SpinningMandala`/`Reveal`).
- Foco visível, ordem de tabulação lógica, labels associados, `aria-invalid`/`aria-describedby` nos
  erros.
- Alvos de toque ≥ 44px; sticky bar não pode cobrir o último campo.

## 7. Decisões
- ✅ **Default da modalidade = retirada** (público local). Quem quer entrega troca em 1 clique.
- ✅ **Cadência do polling = 15s** com `skipPollingIfUnfocused`; após o pagamento os GETs são
  idempotentes (sem estado/efeito para parar).
- ✅ **Retirada no carrinho** — microcópia "retirada é sem custo" no rodapé do minicart (sem exagerar).
- ⬜ **Comportamento se passar de 24h** sem confirmação (ex.: "ainda confirmando — chame no
  WhatsApp"). Hoje a copy promete "até 24h"; não há estado especial de atraso.

## 8. Execução por atos
Ordem sugerida por impacto/custo:
1. ✅ **Cirúrgico, alto impacto:** autofill/a11y + `Label htmlFor`; validação inline; degradação
   graciosa do frete; sticky mobile; bloco de confiança; miniaturas no resumo. — *Ato 2* (`a7d0020`).
2. ✅ **Guest-first** (remove a tela de escolha; link "entrar" inline) + **retirada como default**. —
   *Ato 2* (`a7d0020`).
3. ✅ **Polling + "pagamento confirmado"** nas telas de pedido (convidado e logado), prazo de 24h no
   PixPayment, e **e-mail de confirmação criado do zero** (não existia; `shared/email/order-confirmation.ts`,
   best-effort, com PIX + link de rastreio). — *Ato 3* (`b8b33ef`).
4. ✅ **Refinos do carrinho** (contagem no título, empty-state com CTA, "continuar comprando",
   microcópia de frete) + correção da regressão do **auto-open do minicart** (estado de abertura
   movido para o `cartSlice`). — *Ato 1* (`0f74bc0`, `adab9ba`).

> Cada item é incremental e cobrível por E2E (`tests/specs/store.spec.ts`); o spec foi atualizado ao
> novo fluxo (guest-first + retirada default) no Ato 2.
>
> **Dependência de produção (Ato 3):** o e-mail reutiliza o transporte SMTP do reset de senha
> (`shared/email/transport.ts`) — requer `SMTP_HOST/PORT/USER/PASS/SMTP_FROM` configurados no Render.
