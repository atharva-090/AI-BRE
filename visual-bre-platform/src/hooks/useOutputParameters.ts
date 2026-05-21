import { useState, useEffect, useCallback } from 'react';
import { 
  outputParameterService, 
  OutputParameter, 
  CreateOutputParameterDto,
  UpdateOutputParameterDto,
  PolicyOutputParameter
} from '../services/outputParameterService';

export function useOutputParameters(activeOnly = false) {
  const [parameters, setParameters] = useState<OutputParameter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchParameters = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await outputParameterService.getAll(activeOnly);
      setParameters(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch output parameters');
    } finally {
      setLoading(false);
    }
  }, [activeOnly]);

  useEffect(() => {
    fetchParameters();
  }, [fetchParameters]);

  const createParameter = async (data: CreateOutputParameterDto) => {
    const newParam = await outputParameterService.create(data);
    setParameters(prev => [...prev, newParam].sort((a, b) => a.name.localeCompare(b.name)));
    return newParam;
  };

  const updateParameter = async (id: number, data: UpdateOutputParameterDto) => {
    const updated = await outputParameterService.update(id, data);
    setParameters(prev => prev.map(p => p.id === id ? updated : p));
    return updated;
  };

  const deleteParameter = async (id: number) => {
    await outputParameterService.delete(id);
    setParameters(prev => prev.filter(p => p.id !== id));
  };

  const checkUsage = async (id: number) => {
    return outputParameterService.checkUsage(id);
  };

  return {
    parameters,
    loading,
    error,
    refetch: fetchParameters,
    createParameter,
    updateParameter,
    deleteParameter,
    checkUsage,
  };
}

export function usePolicyOutputParameters(policyId: number | null) {
  const [policyParameters, setPolicyParameters] = useState<PolicyOutputParameter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPolicyParameters = useCallback(async () => {
    if (!policyId) {
      setPolicyParameters([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const data = await outputParameterService.getPolicyOutputParameters(policyId);
      setPolicyParameters(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch policy output parameters');
    } finally {
      setLoading(false);
    }
  }, [policyId]);

  useEffect(() => {
    fetchPolicyParameters();
  }, [fetchPolicyParameters]);

  const updatePolicyParameters = async (outputParameterIds: number[]) => {
    if (!policyId) throw new Error('No policy ID provided');
    await outputParameterService.updatePolicyOutputParameters(policyId, outputParameterIds);
    await fetchPolicyParameters();
  };

  const getAvailableParameters = async (): Promise<OutputParameter[]> => {
    if (!policyId) return [];
    return outputParameterService.getAvailableParametersForPolicy(policyId);
  };

  return {
    policyParameters,
    loading,
    error,
    refetch: fetchPolicyParameters,
    updatePolicyParameters,
    getAvailableParameters,
  };
}
