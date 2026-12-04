import { api } from "@/lib/api";
import type {
  HomeContent,
  HomeSettings,
  HomeSettingsPayload,
} from "./home.types";

export const homeApi = api.injectEndpoints({
  endpoints: (builder) => ({
    // Público: config resolvida (hero + destaques) para a HomePage.
    getHome: builder.query<HomeContent, void>({
      query: () => "/home",
      providesTags: ["HomeSettings"],
    }),
    // Admin: config bruta para o formulário.
    getHomeSettings: builder.query<HomeSettings, void>({
      query: () => "/home/manage",
      providesTags: ["HomeSettings"],
    }),
    updateHomeSettings: builder.mutation<HomeSettings, HomeSettingsPayload>({
      query: (body) => ({ url: "/home/manage", method: "PUT", body }),
      // Invalida a vitrine e a lista de produtos (destaques derivam dela).
      invalidatesTags: ["HomeSettings", "Product"],
    }),
  }),
});

export const {
  useGetHomeQuery,
  useGetHomeSettingsQuery,
  useUpdateHomeSettingsMutation,
} = homeApi;
