import { useParams } from "react-router-dom";
import { useGetAdminCollectionQuery } from "../../products/productsApi";
import AdminCollectionForm from "./AdminCollectionForm";
import PageLoader from "@/components/common/PageLoader";

export default function AdminCollectionFormWrapper() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const { data: collection, isLoading } = useGetAdminCollectionQuery(
    Number(id),
    { skip: !isEditing },
  );

  if (isEditing && isLoading) {
    return <PageLoader label="Carregando coleção…" />;
  }

  return <AdminCollectionForm key={id ?? "new"} collection={collection} />;
}
