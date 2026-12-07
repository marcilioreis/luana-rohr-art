import { Hand } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import ShippingSimulator from "./ShippingSimulator";

// Opções de entrega na PDP. Neste primeiro momento a ÊNFASE é a RETIRADA EM MÃOS
// — é a aba default e em evidência. O cálculo de frete pelos Correios é a opção
// secundária, não selecionada. A retirada é combinada APÓS finalizar o pedido,
// então aqui há só a menção ao processo (sem CTA de contato).
export default function DeliveryOptions() {
  return (
    <div className="mt-6 rounded-xl border p-4">
      <Tabs defaultValue="retirada">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="retirada" data-testid="tab-retirada">
            Retirada em mãos
          </TabsTrigger>
          <TabsTrigger value="frete" data-testid="tab-frete">
            Calcular frete
          </TabsTrigger>
        </TabsList>

        {/* Retirada em mãos — opção principal */}
        <TabsContent value="retirada" className="mt-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Hand className="h-4 w-4" aria-hidden />
            Retirada combinada · sem frete
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Entrega em mãos na região, sem custo de frete. Depois de finalizar o
            pedido, a artista combina com você o ponto e o horário da retirada.
          </p>
        </TabsContent>

        {/* Calcular frete (Correios) — opção secundária */}
        <TabsContent value="frete" className="mt-4">
          <ShippingSimulator />
        </TabsContent>
      </Tabs>
    </div>
  );
}
