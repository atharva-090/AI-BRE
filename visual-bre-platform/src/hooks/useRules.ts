/**
 * Custom hooks for rule data fetching operations
 * Implements React Query for efficient rule management
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api';
import type { Rule } from '@/types';

// Query keys for React Query
export const RULE_QUERY_KEYS = {
  all: ['rules'] as const,
  lists: () => [...RULE_QUERY_KEYS.all, 'list'] as const,
  list: (filters?: any) => [...RULE_QUERY_KEYS.lists(), filters] as const,
};

/**
 * Hook to fetch all available rules for the nodes palette
 * Requirements: 8.3 - Fetch all available rules for dragging onto canvas
 */
export function useRules() {
  return useQuery({
    queryKey: RULE_QUERY_KEYS.list(),
    queryFn: async (): Promise<Rule[]> => {
      const rules = await apiClient.get<Rule>('/rules');
      return rules;
    },
  });
}

/**
 * Hook to fetch active rules only (for canvas operations)
 */
export function useActiveRules() {
  return useQuery({
    queryKey: RULE_QUERY_KEYS.list({ active: true }),
    queryFn: async (): Promise<Rule[]> => {
      const rules = await apiClient.get<Rule>('/rules', { active: 'true' });
      return rules;
    },
  });
}

/**
 * Hook to fetch a single rule by ID
 */
export function useRule(ruleId: number | null) {
  return useQuery({
    queryKey: [...RULE_QUERY_KEYS.all, 'detail', ruleId],
    queryFn: async (): Promise<Rule | null> => {
      if (!ruleId) return null;
      const rule = await apiClient.getById<Rule>('/rules', ruleId);
      return rule;
    },
    enabled: !!ruleId, // Only run query if ruleId is provided
  });
}

/**
 * Hook to delete a rule
 */
export function useDeleteRule() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (ruleId: number) => {
      await apiClient.delete('/rules', ruleId);
    },
    onSuccess: () => {
      // Invalidate and refetch rules list
      queryClient.invalidateQueries({ queryKey: RULE_QUERY_KEYS.all });
    },
  });
}