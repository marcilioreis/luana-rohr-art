import { api } from "../../lib/api";
import type {
  Product,
  ProductListItem,
  AdminProduct,
  ProductPayload,
  ProductVariant,
  VariantPayload,
  ProductImage,
  AdminGalleryItem,
  Collection,
  AdminCollection,
  CollectionPayload,
  AdminRelatedProduct,
} from "./products.types";

export const productsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    // ---- Público ----
    getCollections: builder.query<Collection[], void>({
      query: () => "/products/collections",
      providesTags: ["Collection"],
    }),
    getFeaturedProduct: builder.query<ProductListItem | null, void>({
      query: () => "/products/featured",
      providesTags: ["Product"],
    }),
    getProducts: builder.query<
      ProductListItem[],
      { search?: string; collection?: string } | void
    >({
      query: (args) => {
        const params = new URLSearchParams();
        if (args && "search" in args && args.search)
          params.set("search", args.search);
        if (args && "collection" in args && args.collection)
          params.set("collection", args.collection);
        const qs = params.toString();
        return qs ? `/products?${qs}` : "/products";
      },
      providesTags: ["Product"],
    }),
    getProductBySlug: builder.query<Product, string>({
      query: (slug) => `/products/${slug}`,
      providesTags: (_r, _e, slug) => [{ type: "Product", id: slug }],
    }),
    getRelatedProducts: builder.query<ProductListItem[], string>({
      query: (slug) => `/products/${slug}/related`,
      providesTags: (_r, _e, slug) => [{ type: "RelatedProduct", id: slug }],
    }),

    // ---- Admin ----
    getAdminProducts: builder.query<AdminProduct[], void>({
      query: () => "/products/manage",
      providesTags: ["AdminProduct"],
    }),
    getAdminProduct: builder.query<AdminProduct, number>({
      query: (id) => `/products/manage/${id}`,
      providesTags: (_r, _e, id) => [{ type: "AdminProduct", id }],
    }),
    createProduct: builder.mutation<AdminProduct, ProductPayload>({
      query: (body) => ({ url: "/products", method: "POST", body }),
      invalidatesTags: ["AdminProduct", "Product"],
    }),
    updateProduct: builder.mutation<
      AdminProduct,
      { id: number; body: Partial<ProductPayload> }
    >({
      query: ({ id, body }) => ({
        url: `/products/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: "AdminProduct", id },
        "AdminProduct",
        "Product",
      ],
    }),
    deleteProduct: builder.mutation<void, number>({
      query: (id) => ({ url: `/products/${id}`, method: "DELETE" }),
      invalidatesTags: ["AdminProduct", "Product", "RelatedProduct"],
    }),

    // Produtos relacionados (curadoria manual)
    getAdminRelated: builder.query<AdminRelatedProduct[], number>({
      query: (id) => `/products/manage/${id}/related`,
      providesTags: (_r, _e, id) => [{ type: "RelatedProduct", id }],
    }),
    setAdminRelated: builder.mutation<
      AdminRelatedProduct[],
      { id: number; relatedIds: number[] }
    >({
      query: ({ id, relatedIds }) => ({
        url: `/products/manage/${id}/related`,
        method: "PUT",
        body: { relatedIds },
      }),
      // Relação é bidirecional: invalida todas as consultas de relacionados.
      invalidatesTags: ["RelatedProduct"],
    }),

    // Coleções (admin)
    getAdminCollections: builder.query<AdminCollection[], void>({
      query: () => "/products/collections/manage",
      providesTags: ["AdminCollection"],
    }),
    getAdminCollection: builder.query<AdminCollection, number>({
      query: (id) => `/products/collections/manage/${id}`,
      providesTags: (_r, _e, id) => [{ type: "AdminCollection", id }],
    }),
    createCollection: builder.mutation<AdminCollection, CollectionPayload>({
      query: (body) => ({ url: "/products/collections", method: "POST", body }),
      invalidatesTags: ["AdminCollection", "Collection"],
    }),
    updateCollection: builder.mutation<
      AdminCollection,
      { id: number; body: Partial<CollectionPayload> }
    >({
      query: ({ id, body }) => ({
        url: `/products/collections/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: "AdminCollection", id },
        "AdminCollection",
        "Collection",
        "Product",
      ],
    }),
    deleteCollection: builder.mutation<void, number>({
      query: (id) => ({
        url: `/products/collections/${id}`,
        method: "DELETE",
      }),
      // Apagar uma coleção zera o collectionId dos produtos (FK SET NULL).
      invalidatesTags: [
        "AdminCollection",
        "Collection",
        "Product",
        "AdminProduct",
      ],
    }),

    // Variantes
    createVariant: builder.mutation<
      ProductVariant,
      { productId: number; body: VariantPayload }
    >({
      query: ({ productId, body }) => ({
        url: `/products/${productId}/variants`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_r, _e, { productId }) => [
        { type: "AdminProduct", id: productId },
      ],
    }),
    updateVariant: builder.mutation<
      ProductVariant,
      { variantId: number; productId: number; body: Partial<VariantPayload> }
    >({
      query: ({ variantId, body }) => ({
        url: `/products/variants/${variantId}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_r, _e, { productId }) => [
        { type: "AdminProduct", id: productId },
      ],
    }),
    deleteVariant: builder.mutation<
      void,
      { variantId: number; productId: number }
    >({
      query: ({ variantId }) => ({
        url: `/products/variants/${variantId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_r, _e, { productId }) => [
        { type: "AdminProduct", id: productId },
      ],
    }),

    // Imagens (upload base64 → StorageProvider)
    uploadImage: builder.mutation<
      ProductImage,
      {
        productId: number;
        fileName: string;
        contentBase64: string;
        mimeType: string;
        alt?: string;
        order?: number;
      }
    >({
      query: ({ productId, ...body }) => ({
        url: `/products/${productId}/images`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_r, _e, { productId }) => [
        { type: "AdminProduct", id: productId },
      ],
    }),
    deleteImage: builder.mutation<void, { imageId: number; productId: number }>(
      {
        query: ({ imageId }) => ({
          url: `/products/images/${imageId}`,
          method: "DELETE",
        }),
        invalidatesTags: (_r, _e, { productId }) => [
          { type: "AdminProduct", id: productId },
        ],
      },
    ),

    // Galeria de conteúdo da PDP (admin). As mutations também invalidam "Product"
    // (bare) para que a PDP pública reflita a mudança.
    getGalleryItems: builder.query<AdminGalleryItem[], number>({
      query: (productId) => `/products/manage/${productId}/gallery`,
      providesTags: (_r, _e, productId) => [
        { type: "GalleryItem", id: productId },
      ],
    }),
    uploadGalleryImage: builder.mutation<
      AdminGalleryItem,
      {
        productId: number;
        fileName: string;
        contentBase64: string;
        mimeType: string;
        caption?: string;
        alt?: string;
      }
    >({
      query: ({ productId, ...body }) => ({
        url: `/products/${productId}/gallery/images`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_r, _e, { productId }) => [
        { type: "GalleryItem", id: productId },
        "Product",
      ],
    }),
    updateGalleryItem: builder.mutation<
      AdminGalleryItem,
      {
        itemId: number;
        productId: number;
        body: {
          caption?: string | null;
          alt?: string | null;
          active?: boolean;
          hideCaption?: boolean;
          displayMode?: "embed" | "thumbnail";
        };
      }
    >({
      query: ({ itemId, body }) => ({
        url: `/products/gallery/${itemId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_r, _e, { productId }) => [
        { type: "GalleryItem", id: productId },
        "Product",
      ],
    }),
    deleteGalleryItem: builder.mutation<
      void,
      { itemId: number; productId: number }
    >({
      query: ({ itemId }) => ({
        url: `/products/gallery/${itemId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_r, _e, { productId }) => [
        { type: "GalleryItem", id: productId },
        "Product",
      ],
    }),
    reorderGalleryItems: builder.mutation<
      AdminGalleryItem[],
      { productId: number; orderedIds: number[] }
    >({
      query: ({ productId, orderedIds }) => ({
        url: `/products/${productId}/gallery/order`,
        method: "PUT",
        body: { orderedIds },
      }),
      invalidatesTags: (_r, _e, { productId }) => [
        { type: "GalleryItem", id: productId },
        "Product",
      ],
    }),
    addInstagramItem: builder.mutation<
      AdminGalleryItem,
      {
        productId: number;
        url: string;
        caption?: string;
        hideCaption?: boolean;
        displayMode?: "embed" | "thumbnail";
      }
    >({
      query: ({ productId, ...body }) => ({
        url: `/products/${productId}/gallery/instagram`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_r, _e, { productId }) => [
        { type: "GalleryItem", id: productId },
        "Product",
      ],
    }),
  }),
});

export const {
  useGetCollectionsQuery,
  useGetAdminCollectionsQuery,
  useGetAdminCollectionQuery,
  useCreateCollectionMutation,
  useUpdateCollectionMutation,
  useDeleteCollectionMutation,
  useGetFeaturedProductQuery,
  useGetProductsQuery,
  useGetProductBySlugQuery,
  useGetRelatedProductsQuery,
  useGetAdminRelatedQuery,
  useSetAdminRelatedMutation,
  useGetAdminProductsQuery,
  useGetAdminProductQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useCreateVariantMutation,
  useUpdateVariantMutation,
  useDeleteVariantMutation,
  useUploadImageMutation,
  useDeleteImageMutation,
  useGetGalleryItemsQuery,
  useUploadGalleryImageMutation,
  useUpdateGalleryItemMutation,
  useDeleteGalleryItemMutation,
  useReorderGalleryItemsMutation,
  useAddInstagramItemMutation,
} = productsApi;
