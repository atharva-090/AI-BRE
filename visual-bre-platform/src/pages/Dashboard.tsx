import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PolicyTable, CategoryAttributeView, PolicyDetailsSidebar, DeletePolicyDialog, RulesView } from '@/components/dashboard';
import { usePolicies } from '@/hooks/usePolicies';
import { useCategories, useAttributes } from '@/hooks/useCategories';
import { policyService } from '@/services/policyService';
import { useToast } from '@/components/ui/toast';
import type { Policy } from '@/types';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState<'policies' | 'categories' | 'rules'>('policies');
  const [selectedPolicy, setSelectedPolicy] = useState<Policy | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  
  // Delete dialog state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [policyToDelete, setPolicyToDelete] = useState<Policy | null>(null);

  // Data fetching
  const { data: policies = [], isLoading: policiesLoading, refetch: refetchPolicies } = usePolicies();
  const { data: categories = [], isLoading: categoriesLoading } = useCategories();
  const { data: attributes = [], isLoading: attributesLoading } = useAttributes();

  // Event handlers
  const handleTabChange = (tab: string) => {
    setActiveTab(tab as 'policies' | 'categories' | 'rules');
    setSelectedPolicy(null); // Clear selection when switching tabs
  };

  const handlePolicySelect = (policy: Policy) => {
    setSelectedPolicy(policy);
  };

  const handlePolicyEdit = (policyId: number) => {
    navigate(`/policies/${policyId}/edit`);
  };

  const handlePolicyTest = (policyId: number) => {
    // TODO: Implement policy testing modal
    console.log('Test policy:', policyId);
  };

  const handlePolicyDelete = (policyId: number) => {
    const policy = policies.find(p => p.id === policyId);
    if (policy) {
      setPolicyToDelete(policy);
      setDeleteDialogOpen(true);
    }
  };

  const handleDeleteConfirm = async (policyId: number) => {
    try {
      const result = await policyService.deletePolicy(policyId);
      
      if (result.success) {
        // Show success toast
        addToast({
          type: 'success',
          title: 'Policy Deleted Successfully',
          description: `"${result.deleted_policy?.name}" has been permanently deleted.`,
          duration: 5000,
        });
        
        // Close sidebar if the deleted policy was selected
        if (selectedPolicy?.id === policyId) {
          setSelectedPolicy(null);
        }
        
        // Refetch policies to update the list
        refetchPolicies();
      }
    } catch (error) {
      // Show error toast
      addToast({
        type: 'error',
        title: 'Failed to Delete Policy',
        description: error instanceof Error ? error.message : 'An unexpected error occurred.',
        duration: 7000,
      });
    }
  };

  const handleCreatePolicy = () => {
    // TODO: Implement policy creation
    console.log('Create new policy');
  };

  const handleCategorySelect = (categoryId: number) => {
    setSelectedCategoryId(categoryId);
  };

  const handleCloseSidebar = () => {
    setSelectedPolicy(null);
  };

  // Loading states
  if (policiesLoading || categoriesLoading || attributesLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <DashboardLayout
      activeTab={activeTab}
      onTabChange={handleTabChange}
      showRightSidebar={!!selectedPolicy}
      rightSidebar={
        selectedPolicy && (
          <PolicyDetailsSidebar
            policy={selectedPolicy}
            onClose={handleCloseSidebar}
            onEdit={handlePolicyEdit}
            onTest={handlePolicyTest}
            onDelete={handlePolicyDelete}
          />
        )
      }
    >
      {activeTab === 'policies' && (
        <PolicyTable
          policies={policies}
          onEdit={handlePolicyEdit}
          onTest={handlePolicyTest}
          onDelete={handlePolicyDelete}
          onPolicySelect={handlePolicySelect}
          selectedPolicyId={selectedPolicy?.id || null}
          isLoading={policiesLoading}
          onCreatePolicy={handleCreatePolicy}
        />
      )}
      
      {activeTab === 'categories' && (
        <CategoryAttributeView
          categories={categories}
          attributes={attributes}
          selectedCategoryId={selectedCategoryId}
          onCategorySelect={handleCategorySelect}
        />
      )}

      {activeTab === 'rules' && (
        <RulesView />
      )}

      {/* Delete Confirmation Dialog */}
      <DeletePolicyDialog
        policy={policyToDelete}
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleDeleteConfirm}
      />
    </DashboardLayout>
  );
};