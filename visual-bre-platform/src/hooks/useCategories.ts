/**
 * Custom hooks for category and attribute data fetching operations
 * Implements React Query for efficient data management
 */

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api';
import type { Category, Attribute } from '@/types';

// Query keys for React Query
export const CATEGORY_QUERY_KEYS = {
  all: ['categories'] as const,
  lists: () => [...CATEGORY_QUERY_KEYS.all, 'list'] as const,
  list: (filters?: any) => [...CATEGORY_QUERY_KEYS.lists(), filters] as const,
};

export const ATTRIBUTE_QUERY_KEYS = {
  all: ['attributes'] as const,
  lists: () => [...ATTRIBUTE_QUERY_KEYS.all, 'list'] as const,
  list: (filters?: any) => [...ATTRIBUTE_QUERY_KEYS.lists(), filters] as const,
  byCategory: (categoryId: number) => [...ATTRIBUTE_QUERY_KEYS.all, 'category', categoryId] as const,
};

/**
 * Hook to fetch all categories
 * Requirements: 4.3 - Display categories grouped by their parent categories
 */
export function useCategories() {
  return useQuery({
    queryKey: CATEGORY_QUERY_KEYS.list(),
    queryFn: async (): Promise<Category[]> => {
      const categories = await apiClient.get<Category>('/categories');
      return categories;
    },
  });
}

/**
 * Hook to fetch all attributes with category information
 * Requirements: 4.4 - Display attributes table for selected category
 */
export function useAttributes() {
  return useQuery({
    queryKey: ATTRIBUTE_QUERY_KEYS.list(),
    queryFn: async (): Promise<Attribute[]> => {
      const attributes = await apiClient.get<Attribute>('/attributes');
      return attributes;
    },
  });
}

/**
 * Hook to fetch attributes for a specific category
 * Requirements: 4.4 - Display attributes table for selected category
 */
export function useAttributesByCategory(categoryId: number | null) {
  return useQuery({
    queryKey: ATTRIBUTE_QUERY_KEYS.byCategory(categoryId || 0),
    queryFn: async (): Promise<Attribute[]> => {
      if (!categoryId) return [];
      const attributes = await apiClient.get<Attribute>(`/categories/${categoryId}/attributes`);
      return attributes;
    },
    enabled: !!categoryId, // Only run query if categoryId is provided
  });
}