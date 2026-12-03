import { useParams } from "react-router-dom";
import { useGetPromotionQuery } from "./promotionsApi";
import AdminPromotionForm from "./AdminPromotionForm";
import PageLoader from "@/components/common/PageLoader";

export default function AdminPromotionFormWrapper() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const { data: promotion, isLoading } = useGetPromotionQuery(Number(id), {
    skip: !isEditing,
  });

  if (isEditing && isLoading) {
    return <PageLoader label="Carregando promoção…" />;
  }

  return <AdminPromotionForm key={id ?? "new"} promotion={promotion} />;
}
