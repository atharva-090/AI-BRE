/**
 * Custom hooks for policy data fetching operations
 * Implements React Query for efficient data management
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api';
import type { PolicyListItem, PolicyDetail } from '@/types';

// Query keys for React Query
export const POLICY_QUERY_KEYS = {
  all: ['policies'] as const,
  lists: () => [...POLICY_QUERY_KEYS.all, 'list'] as const,
  list: (filters?: any) => [...POLICY_QUERY_KEYS.lists(), filters] as const,
  details: () => [...POLICY_QUERY_KEYS.all, 'detail'] as const,
  detail: (id: number) => [...POLICY_QUERY_KEYS.details(), id] as const,
};

/**
 * Hook to fetch all policies (lightweight for dashboard)
 * Requirements: 8.1 - Fast loading without heavy canvas_json
 */
export function usePolicies() {
  return useQuery({
    queryKey: POLICY_QUERY_KEYS.list(),
    queryFn: async (): Promise<PolicyListItem[]> => {
      try {
        const policies = await apiClient.get<PolicyListItem>('/policies');
        return policies || [];
      } catch (error) {
        // Enhanced error handling for policy list
        if (error instanceof Error) {
          if (error.message.includes('403')) {
            throw new Error('You do not have permission to view policies');
          }
          if (error.message.includes('500')) {
            throw new Error('Server error occurred while loading policies');
          }
        }
        throw error;
      }
    },
    retry: 2,
    staleTime: 2 * 60 * 1000, // Consider data fresh for 2 minutes
    gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes
  });
}

/**
 * Hook to fetch a single policy with full details including canvas_json
 * Requirements: 8.2 - Complete policy details for canvas rendering
 * Requirements: 5.3 - Reconstruct canvas from fetched JSON data
 */
export function usePolicy(policyId: number) {
  return useQuery({
    queryKey: POLICY_QUERY_KEYS.detail(policyId),
    queryFn: async (): Promise<PolicyDetail | null> => {
      if (!policyId) return null;
      
      try {
        const policy = await apiClient.getById<PolicyDetail>('/policies', policyId);
        
        // Validate canvas_json structure if it exists
        if (policy && policy.canvas_json) {
          // Ensure canvas_json has the expected structure
          if (!policy.canvas_json.nodes) {
            policy.canvas_json.nodes = [];
          }
          if (!policy.canvas_json.edges) {
            policy.canvas_json.edges = [];
          }
        } else if (policy) {
          // Initialize empty canvas_json if it doesn't exist
          policy.canvas_json = {
            nodes: [],
            edges: []
          };
        }
        
        return policy;
      } catch (error) {
        // Enhanced error handling with more specific error messages
        if (error instanceof Error) {
          if (error.message.includes('404')) {
            throw new Error(`Policy with ID ${policyId} not found`);
          }
          if (error.message.includes('403')) {
            throw new Error('You do not have permission to access this policy');
          }
          if (error.message.includes('500')) {
            throw new Error('Server error occurred while loading the policy');
          }
        }
        throw error;
      }
    },
    enabled: !!policyId, // Only run query if policyId is provided
    retry: (failureCount, error) => {
      // Don't retry on 404 errors (policy not found)
      if (error instanceof Error && error.message.includes('404')) {
        return false;
      }
      // Retry up to 2 times for other errors
      return failureCount < 2;
    },
    staleTime: 5 * 60 * 1000, // Consider data fresh for 5 minutes
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes
  });
}

/**
 * Hook to create a new policy
 */
export function useCreatePolicy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (policyData: Partial<PolicyDetail>): Promise<PolicyDetail> => {
      const policy = await apiClient.post<PolicyDetail>('/policies', policyData);
      return policy;
    },
    onSuccess: () => {
      // Invalidate and refetch policies list
      queryClient.invalidateQueries({ queryKey: POLICY_QUERY_KEYS.lists() });
    },
  });
}

/**
 * Hook to update an existing policy
 */
export function useUpdatePolicy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...policyData }: Partial<PolicyDetail> & { id: number }): Promise<PolicyDetail> => {
      const policy = await apiClient.patch<PolicyDetail>('/policies', id, policyData);
      return policy;
    },
    onSuccess: (data) => {
      // Update the specific policy in cache
      queryClient.setQueryData(POLICY_QUERY_KEYS.detail(data.id), data);
      // Invalidate policies list to refresh
      queryClient.invalidateQueries({ queryKey: POLICY_QUERY_KEYS.lists() });
    },
  });
}

/**
 * Hook to delete a policy
 */
export function useDeletePolicy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (policyId: number): Promise<void> => {
      await apiClient.delete('/policies', policyId);
    },
    onSuccess: (_, policyId) => {
      // Remove from cache
      queryClient.removeQueries({ queryKey: POLICY_QUERY_KEYS.detail(policyId) });
      // Invalidate policies list
      queryClient.invalidateQueries({ queryKey: POLICY_QUERY_KEYS.lists() });
    },
  });
}