import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

import { Loader2 } from 'lucide-react';
import { deployService } from '@/services/deployService';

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

interface DeployPolicyDialogProps {
  onClose: () => void;
  onSuccess: () => void;
}

export const DeployPolicyDialog: React.FC<DeployPolicyDialogProps> = ({
  onClose,
  onSuccess,
}) => {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [selectedPolicyId, setSelectedPolicyId] = useState<number | null>(null);
  const [validation, setValidation] = useState<DeployValidation | null>(null);
  const [loading, setLoading] = useState(false);
  const [deploying, setDeploying] = useState(false);


  useEffect(() => {
    fetchPolicies();
  }, []);

  const fetchPolicies = async () => {
    try {
      const data = await deployService.getPolicies();
      // Filter to only show Active policies
      const activePolicies = data.filter((p: Policy) => p.status === 'Active');
      setPolicies(activePolicies);
    } catch (error) {
      console.error('Failed to fetch policies:', error);
    }
  };

  const handlePolicySelect = async (policyId: number) => {
    setSelectedPolicyId(policyId);
    setLoading(true);
    
    try {
      const validationData = await deployService.validateDeployment(policyId);
      setValidation(validationData);
    } catch (error) {
      console.error('Failed to validate policy:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeploy = async () => {
    if (!selectedPolicyId) return;
    
    setDeploying(true);
    try {
      await deployService.deployPolicy(selectedPolicyId);
      onSuccess();
    } catch (error) {
      console.error('Failed to deploy policy:', error);
      alert('Failed to deploy policy. Please try again.');
    } finally {
      setDeploying(false);
    }
  };



  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Deploy Policy</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Policy Selection */}
          <div>
            <label className="text-sm font-medium mb-2 block">Select Policy</label>
            <select
              className="w-full p-2 border rounded"
              value={selectedPolicyId || ''}
              onChange={(e) => handlePolicySelect(Number(e.target.value))}
            >
              <option value="">Choose a policy...</option>
              {policies.map((policy) => (
                <option key={policy.id} value={policy.id}>
                  {policy.name} ({policy.status})
                </option>
              ))}
            </select>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          )}

          {/* Validation Results */}
          {validation && !loading && (
            <div className="space-y-4">
              {/* Policy Details */}
              <div className="bg-muted p-4 rounded-lg">
                <h3 className="font-semibold mb-2">Policy Details</h3>
                <div className="space-y-1 text-sm">
                  <p><span className="font-medium">Name:</span> {validation.policy.name}</p>
                  {validation.policy.description && (
                    <p><span className="font-medium">Description:</span> {validation.policy.description}</p>
                  )}
                  <p><span className="font-medium">Status:</span> {validation.policy.status}</p>
                </div>
              </div>

              {/* Input Parameters */}
              <div className="bg-muted p-4 rounded-lg">
                <h3 className="font-semibold mb-2">Input Parameters</h3>
                {validation.input_parameters.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {validation.input_parameters.map((param, idx) => (
                      <span key={idx} className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-sm">
                        {param}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No input parameters defined</p>
                )}
              </div>

              {/* Output Parameters */}
              <div className="bg-muted p-4 rounded-lg">
                <h3 className="font-semibold mb-2">Output Parameters</h3>
                {validation.output_parameters.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {validation.output_parameters.map((param, idx) => (
                      <span key={idx} className="px-2 py-1 bg-green-100 text-green-800 rounded text-sm">
                        {param}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No output parameters defined</p>
                )}
              </div>


            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={deploying}>
            Cancel
          </Button>
          <Button
            onClick={handleDeploy}
            disabled={!validation || deploying}
          >
            {deploying ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Deploying...
              </>
            ) : (
              'Deploy Policy'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
