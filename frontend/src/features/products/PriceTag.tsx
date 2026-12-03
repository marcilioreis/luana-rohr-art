import { formatBRL } from "@/utils/format";
import { cn } from "@/lib/utils";
import type { EffectivePrice } from "@/utils/pricing";

interface Props {
  pricing: EffectivePrice;
  priceOnRequest?: boolean;
  // "sm" para o card (PLP); "lg" para a página do produto (PDP).
  size?: "sm" | "lg";
  className?: string;
}

// Exibe o preço com suporte a "De/Por": quando há promoção, mostra o preço cheio
// riscado + o preço promocional em destaque + um selo de desconto. Peças "sob
// consulta" não têm preço nem promoção.
export default function PriceTag({
  pricing,
  priceOnRequest,
  size = "sm",
  className,
}: Props) {
  const priceClass = size === "lg" ? "text-2xl" : "text-lg";

  if (priceOnRequest) {
    return (
      <p
        className={cn(priceClass, "font-semibold text-brand-red", className)}
        data-testid="price-on-request"
      >
        Sob consulta
      </p>
    );
  }

  if (!pricing.onSale) {
    return (
      <p
        className={cn(priceClass, "font-semibold text-brand-red", className)}
        data-testid="price-current"
      >
        {formatBRL(pricing.effectivePrice)}
      </p>
    );
  }

  return (
    <div
      className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-1", className)}
      data-testid="price-sale"
    >
      <span
        className={cn(
          "text-muted-foreground line-through",
          size === "lg" ? "text-base" : "text-sm",
        )}
        data-testid="price-regular"
      >
        {formatBRL(pricing.regularPrice)}
      </span>
      <span
        className={cn(priceClass, "font-semibold text-brand-red")}
        data-testid="price-current"
      >
        {formatBRL(pricing.effectivePrice)}
      </span>
      <span
        className={cn(
          "rounded-full bg-brand-red/10 px-2 py-0.5 font-medium text-brand-red",
          size === "lg" ? "text-xs" : "text-[11px]",
        )}
        data-testid="price-discount"
      >
        -{pricing.discountPercent}%
      </span>
    </div>
  );
}
