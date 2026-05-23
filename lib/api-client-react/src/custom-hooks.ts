import { useMutation, useQueryClient, useQuery, UseQueryOptions } from '@tanstack/react-query';
import { customFetch } from './custom-fetch';

export const useGetNewsInternal = (params?: { limit?: number; offset?: number; sort?: string }, options?: { query?: UseQueryOptions }) => {
  return useQuery({
    queryKey: ['/api/news-internal', params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.limit) searchParams.append('limit', params.limit.toString());
      if (params?.offset) searchParams.append('offset', params.offset.toString());
      if (params?.sort) searchParams.append('sort', params.sort);
      
      const res = await customFetch(`/api/news?${searchParams.toString()}`);
      return res as { items: any[] };
    },
    ...options?.query
  });
};

export const useGetUsers = (params?: { limit?: number }, options?: { query?: UseQueryOptions }) => {
  return useQuery({
    queryKey: ['/api/users', params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (params?.limit) searchParams.append('limit', params.limit.toString());
      
      const res = await customFetch(`/api/users?${searchParams.toString()}`);
      return res as { items: any[] };
    },
    ...options?.query
  });
};
