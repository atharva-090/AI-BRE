interface Policy {
  id: number;
  name: string;
  description: string;
  status: string;
}

interface UnconfiguredPath {
  end_node_id: string;
  end_node_label: string;
  execution_path: Record<string, string>;
  path_hash: string;
}

interface DeployValidation {
  policy: Policy;
  input_parameters: string[];
  output_parameters: string[];
  unconfigured_paths: UnconfiguredPath[];
  total_paths: number;
  configured_paths: number;
  can_deploy: boolean;
}

export const deployService = {
  async getPolicies(): Promise<Policy[]> {
    const response = await fetch('http://localhost:3000/policies');
    if (!response.ok) throw new Error('Failed to fetch policies');
    return response.json();
  },

  async validateDeployment(policyId: number): Promise<DeployValidation> {
    const response = await fetch(`http://localhost:3000/policies/${policyId}/validate-deployment`);
    if (!response.ok) throw new Error('Failed to validate deployment');
    return response.json();
  },

  async deployPolicy(policyId: number): Promise<void> {
    // Deploy through n8n webhook
    const response = await fetch('http://localhost:5678/webhook/e5439010-928b-412a-870c-b366d457725b', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ policy_id: policyId }),
    });
    if (!response.ok) throw new Error('Failed to deploy policy');
  },
};
