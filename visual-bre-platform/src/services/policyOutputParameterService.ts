// Service for policy output parameters using db-proxy for GET and n8n for POST
const DB_PROXY_URL = 'http://localhost:3000';
const N8N_WEBHOOK_URL = 'http://localhost:5678/webhook/25e4923c-34df-4783-8417-da5265c041b8';

export interface OutputParameter {
  id: number;
  name: string;
  data_type: string;
  description?: string;
  is_active: boolean;
}

export interface PolicyOutputParameter {
  id: number;
  policy_id: number;
  output_parameter_id: number;
  parameter_name: string;
  data_type: string;
  description?: string;
  display_order: number;
}

class PolicyOutputParameterService {
  // Fetch all output parameters from db-proxy
  async getAllOutputParameters(activeOnly = true): Promise<OutputParameter[]> {
    const url = activeOnly 
      ? `${DB_PROXY_URL}/output-parameters?is_active=true`
      : `${DB_PROXY_URL}/output-parameters`;
    
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch output parameters');
    return response.json();
  }

  // Fetch policy's selected output parameters from db-proxy
  async getPolicyOutputParameters(policyId: number): Promise<PolicyOutputParameter[]> {
    const response = await fetch(`${DB_PROXY_URL}/policies/${policyId}/output-parameters`);
    if (!response.ok) throw new Error('Failed to fetch policy output parameters');
    return response.json();
  }

  // Get output parameters that are actually used in end node configurations
  async getUsedOutputParameters(policyId: number): Promise<string[]> {
    try {
      const url = `${DB_PROXY_URL}/policies/${policyId}/used-output-parameters`;
      console.log('Fetching used parameters from:', url);
      
      const response = await fetch(url);
      console.log('Response status:', response.status);
      console.log('Response ok:', response.ok);
      
      if (!response.ok) {
        // If endpoint doesn't exist, return empty array
        if (response.status === 404) {
          console.log('Endpoint not found (404), returning empty array');
          return [];
        }
        throw new Error('Failed to fetch used output parameters');
      }
      
      const data = await response.json();
      console.log('Used parameters response data:', data);
      console.log('Data type:', typeof data);
      console.log('Is array:', Array.isArray(data));
      
      // Expecting array of parameter names: ["param1", "param2"]
      const result = Array.isArray(data) ? data : [];
      console.log('Returning:', result);
      return result;
    } catch (error) {
      console.error('Error fetching used parameters:', error);
      return [];
    }
  }

  // Save policy output parameters via n8n webhook
  async savePolicyOutputParameters(policyId: number, outputParameterIds: number[]): Promise<void> {
    const payload = {
      action: 'update_policy_output_parameters',
      policyId,
      outputParameterIds,
      timestamp: new Date().toISOString()
    };

    console.log('=== SAVING POLICY OUTPUT PARAMETERS ===');
    console.log('Webhook URL:', N8N_WEBHOOK_URL);
    console.log('Payload:', JSON.stringify(payload, null, 2));

    try {
      const response = await fetch(N8N_WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      console.log('Response status:', response.status);
      console.log('Response ok:', response.ok);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Error response:', errorText);
        throw new Error(`Failed to save: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      console.log('Success response:', result);
      console.log('=== SAVE COMPLETE ===');
    } catch (error) {
      console.error('=== SAVE FAILED ===');
      console.error('Error:', error);
      throw error;
    }
  }
}

export const policyOutputParameterService = new PolicyOutputParameterService();
