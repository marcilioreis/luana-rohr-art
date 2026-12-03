import { api } from "../../../lib/api";
import type { Promotion, PromotionPayload } from "./promotions.types";

export const promotionsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getPromotions: builder.query<Promotion[], void>({
      query: () => "/promotions",
      providesTags: ["AdminPromotion"],
    }),
    getPromotion: builder.query<Promotion, number>({
      query: (id) => `/promotions/${id}`,
      providesTags: (_r, _e, id) => [{ type: "AdminPromotion", id }],
    }),
    createPromotion: builder.mutation<Promotion, PromotionPayload>({
      query: (body) => ({ url: "/promotions", method: "POST", body }),
      // Promoções mudam o preço efetivo das leituras públicas → invalida produtos.
      invalidatesTags: ["AdminPromotion", "Product", "AdminProduct"],
    }),
    updatePromotion: builder.mutation<
      Promotion,
      { id: number; body: PromotionPayload }
    >({
      query: ({ id, body }) => ({
        url: `/promotions/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: ["AdminPromotion", "Product", "AdminProduct"],
    }),
    deletePromotion: builder.mutation<void, number>({
      query: (id) => ({ url: `/promotions/${id}`, method: "DELETE" }),
      invalidatesTags: ["AdminPromotion", "Product", "AdminProduct"],
    }),
  }),
});

export const {
  useGetPromotionsQuery,
  useGetPromotionQuery,
  useCreatePromotionMutation,
  useUpdatePromotionMutation,
  useDeletePromotionMutation,
} = promotionsApi;
