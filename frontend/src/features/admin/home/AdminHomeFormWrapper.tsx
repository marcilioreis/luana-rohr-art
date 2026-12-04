import { useGetHomeSettingsQuery } from "./homeApi";
import AdminHomeForm from "./AdminHomeForm";
import Skeleton from "@/components/common/Skeleton";

export default function AdminHomeFormWrapper() {
  const { data, isLoading } = useGetHomeSettingsQuery();

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  // key força remount ao salvar (reinicializa o estado a partir dos dados novos).
  return (
    <AdminHomeForm key={String(data.updatedAt ?? "new")} settings={data} />
  );
}
