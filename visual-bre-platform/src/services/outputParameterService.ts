import { API_BASE_URL } from '../config';

export interface OutputParameter {
  id: number;
  name: string;
  data_type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateOutputParameterDto {
  name: string;
  data_type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description?: string;
}

export interface UpdateOutputParameterDto {
  name?: string;
  data_type?: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description?: string;
  is_active?: boolean;
}

export interface PolicyOutputParameter {
  id: number;
  policy_id: number;
  output_parameter_id: number;
  is_required: boolean;
  display_order: number;
  created_at: string;
  parameter_name?: string;
  data_type?: string;
  description?: string;
}

class OutputParameterService {
  private baseUrl = `${API_BASE_URL}/output-parameters`;
  private policyOutputUrl = `${API_BASE_URL}/policies`;

  // ============================================================================
  // Output Parameters (Master List)
  // ============================================================================

  async getAll(activeOnly = false): Promise<OutputParameter[]> {
    const url = activeOnly
      ? `${this.baseUrl}?is_active=true`
      : this.baseUrl;

    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch output parameters');
    return response.json();
  }

  async getById(id: number): Promise<OutputParameter> {
    const response = await fetch(`${this.baseUrl}/${id}`);
    if (!response.ok) throw new Error('Failed to fetch output parameter');
    return response.json();
  }

  async create(data: CreateOutputParameterDto): Promise<OutputParameter> {
    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to create output parameter: ${error}`);
    }
    return response.json();
  }

  async update(id: number, data: UpdateOutputParameterDto): Promise<OutputParameter> {
    const response = await fetch(`${this.baseUrl}/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to update output parameter: ${error}`);
    }
    return response.json();
  }

  async delete(id: number): Promise<void> {
    const response = await fetch(`${this.baseUrl}/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to delete output parameter: ${error}`);
    }
  }

  async checkUsage(id: number): Promise<{ usedInPolicies: number[] }> {
    const response = await fetch(`${this.baseUrl}/${id}/usage`);
    if (!response.ok) throw new Error('Failed to check usage');
    return response.json();
  }

  // ============================================================================
  // Policy Output Parameters
  // ============================================================================

  async getPolicyOutputParameters(policyId: number): Promise<PolicyOutputParameter[]> {
    const response = await fetch(`${this.policyOutputUrl}/${policyId}/output-parameters`);
    if (!response.ok) throw new Error('Failed to fetch policy output parameters');
    return response.json();
  }

  async addParameterToPolicy(
    policyId: number,
    outputParameterId: number,
    displayOrder = 0
  ): Promise<PolicyOutputParameter> {
    const response = await fetch(`${this.policyOutputUrl}/${policyId}/output-parameters`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        outputParameterId,
        displayOrder,
      }),
    });
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to add parameter to policy: ${error}`);
    }
    return response.json();
  }

  async removeParameterFromPolicy(policyId: number, outputParameterId: number): Promise<void> {
    const response = await fetch(
      `${this.policyOutputUrl}/${policyId}/output-parameters/${outputParameterId}`,
      { method: 'DELETE' }
    );
    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to remove parameter from policy: ${error}`);
    }
  }

  async updatePolicyOutputParameters(
    policyId: number,
    outputParameterIds: number[]
  ): Promise<void> {
    const response = await fetch(`${this.policyOutputUrl}/${policyId}/output-parameters`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ outputParameterIds }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to update policy output parameters: ${error}`);
    }
  }

  async getAvailableParametersForPolicy(policyId: number): Promise<OutputParameter[]> {
    const policyParams = await this.getPolicyOutputParameters(policyId);

    // Fetch full details for each parameter
    const parameterIds = policyParams.map(pp => pp.output_parameter_id);
    const allParams = await this.getAll(true); // active only

    return allParams.filter(param => parameterIds.includes(param.id));
  }
}

export const outputParameterService = new OutputParameterService();
