// Policy deletion service
interface DeletePolicyResponse {
  success: boolean;
  message?: string;
  deleted_policy?: {
    id: number;
    name: string;
    description: string;
  };
  deletion_summary?: {
    nodes_deleted: number;
    connections_deleted: number;
    rules_deleted: number;
    timestamp: string;
  };
  error?: string;
  details?: string;
}

export const policyService = {
  async deletePolicy(policyId: number): Promise<DeletePolicyResponse> {
    try {
      const response = await fetch('http://localhost:5678/webhook/f5d72910-d39c-4801-94c7-6de27eb4ff87', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          policy_id: policyId,
          confirm_deletion: true,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result: DeletePolicyResponse = await response.json();

      if (!result.success) {
        throw new Error(result.error || result.details || 'Failed to delete policy');
      }

      return result;
    } catch (error) {
      console.error('Policy deletion failed:', error);
      throw error;
    }
  },
};