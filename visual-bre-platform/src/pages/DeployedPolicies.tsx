import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Rocket, AlertCircle, FileText } from 'lucide-react';
import { DeployPolicyDialog } from '@/components/deploy/DeployPolicyDialog';
import { PolicyDocsDialog } from '@/components/deploy/PolicyDocsDialog';

interface DeployedPolicy {
  id: number;
  policy_id: number;
  policy_name: string;
  version: string;
  deployed_at: string;
  deployed_by: string;
  status: 'active' | 'inactive';
}

interface PolicyDocs {
  id: number;
  policy_id: number;
  policy_name: string;
  url: string;
  api_endpoint: string;
  request_format: any;
  response_format: any;
  deployed_version: string;
  deployed_at: string;
}

export const DeployedPolicies: React.FC = () => {
  const [deployedPolicies, setDeployedPolicies] = useState<DeployedPolicy[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeployDialog, setShowDeployDialog] = useState(false);
  const [selectedDocs, setSelectedDocs] = useState<PolicyDocs | null>(null);

  useEffect(() => {
    fetchDeployedPolicies();
  }, []);

  const fetchDeployedPolicies = async () => {
    try {
      const response = await fetch('http://localhost:3000/deployed-policies');
      const data = await response.json();
      setDeployedPolicies(data);
    } catch (error) {
      console.error('Failed to fetch deployed policies:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeploySuccess = () => {
    fetchDeployedPolicies();
    setShowDeployDialog(false);
  };

  const handleViewDocs = async (policyId: number) => {
    try {
      const response = await fetch(`http://localhost:3000/deployed-policies/${policyId}/docs`);
      const docs = await response.json();
      setSelectedDocs(docs);
    } catch (error) {
      console.error('Failed to fetch policy docs:', error);
      alert('Failed to load policy documentation');
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Deployed Policies</h1>
          <p className="text-muted-foreground">
            Manage and deploy your business rule policies
          </p>
        </div>
        <Button onClick={() => setShowDeployDialog(true)}>
          <Rocket className="h-4 w-4 mr-2" />
          Publish New Policy
        </Button>
      </div>

      {loading ? (
        <div className="bg-card p-6 rounded-lg border">
          <p className="text-muted-foreground text-center py-8">Loading...</p>
        </div>
      ) : deployedPolicies.length === 0 ? (
        <div className="bg-card p-6 rounded-lg border">
          <div className="flex flex-col items-center justify-center py-12">
            <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground text-center mb-4">
              No policies deployed yet
            </p>
            <Button onClick={() => setShowDeployDialog(true)}>
              <Rocket className="h-4 w-4 mr-2" />
              Deploy Your First Policy
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {deployedPolicies.map((policy) => (
            <div key={policy.id} className="bg-card p-4 rounded-lg border">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">{policy.policy_name}</h3>
                  <p className="text-sm text-muted-foreground">
                    Version {policy.version} • Deployed {new Date(policy.deployed_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleViewDocs(policy.id)}
                  >
                    <FileText className="h-4 w-4 mr-2" />
                    View Docs
                  </Button>
                  <span className={`px-2 py-1 rounded text-xs ${
                    policy.status === 'active' 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {policy.status}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showDeployDialog && (
        <DeployPolicyDialog
          onClose={() => setShowDeployDialog(false)}
          onSuccess={handleDeploySuccess}
        />
      )}

      {selectedDocs && (
        <PolicyDocsDialog
          docs={selectedDocs}
          onClose={() => setSelectedDocs(null)}
        />
      )}
    </div>
  );
};
