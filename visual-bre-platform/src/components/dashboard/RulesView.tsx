import React, { useState } from 'react';
import { Trash2, AlertCircle, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { useRules, useDeleteRule } from '@/hooks/useRules';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export const RulesView: React.FC = () => {
  const { data: rules = [], isLoading, error } = useRules();
  const deleteRule = useDeleteRule();
  const { addToast } = useToast();
  
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [ruleToDelete, setRuleToDelete] = useState<{ id: number; name: string } | null>(null);

  const handleDeleteClick = (ruleId: number, ruleName: string) => {
    setRuleToDelete({ id: ruleId, name: ruleName });
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!ruleToDelete) return;

    try {
      await deleteRule.mutateAsync(ruleToDelete.id);
      
      addToast({
        type: 'success',
        title: 'Rule Deleted',
        description: `"${ruleToDelete.name}" has been deleted successfully.`,
        duration: 3000,
      });
      
      setDeleteDialogOpen(false);
      setRuleToDelete(null);
    } catch (error: any) {
      addToast({
        type: 'error',
        title: 'Failed to Delete Rule',
        description: error.message || 'This rule may be in use by one or more policies.',
        duration: 5000,
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64 text-destructive">
        <AlertCircle className="h-5 w-5 mr-2" />
        <span>Error loading rules: {error.message}</span>
      </div>
    );
  }

  if (rules.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
        <AlertCircle className="h-12 w-12 mb-4" />
        <p className="text-lg font-medium">No rules found</p>
        <p className="text-sm">Create rules via chat or policy editor</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold">Rules Library</h2>
          <span className="text-sm text-muted-foreground">{rules.length} rules</span>
        </div>

        <div className="grid gap-4">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className="border rounded-lg p-4 hover:shadow-md transition-shadow bg-card"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold text-lg">{rule.name}</h3>
                    {!rule.is_active && (
                      <span className="text-xs px-2 py-1 bg-gray-200 text-gray-700 rounded">
                        Inactive
                      </span>
                    )}
                  </div>

                  {rule.description && (
                    <p className="text-sm text-muted-foreground mb-3">{rule.description}</p>
                  )}

                  <div className="space-y-2">
                    {/* Pass Expression */}
                    {rule.pass_expression && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <div className="flex-1">
                          <p className="text-xs font-medium text-green-700 mb-1">Pass Condition</p>
                          <code className="text-xs bg-green-50 text-green-800 px-2 py-1 rounded block break-all">
                            {rule.pass_expression}
                          </code>
                        </div>
                      </div>
                    )}

                    {/* Fail Expression */}
                    {rule.fail_expression && (
                      <div className="flex items-start gap-2">
                        <XCircle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
                        <div className="flex-1">
                          <p className="text-xs font-medium text-red-700 mb-1">Fail Condition</p>
                          <code className="text-xs bg-red-50 text-red-800 px-2 py-1 rounded block break-all">
                            {rule.fail_expression}
                          </code>
                        </div>
                      </div>
                    )}

                    {/* Backward compatibility - single expression */}
                    {!rule.pass_expression && !rule.fail_expression && rule.expression && (
                      <div className="flex items-start gap-2">
                        <AlertCircle className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                        <div className="flex-1">
                          <p className="text-xs font-medium text-blue-700 mb-1">Expression (Legacy)</p>
                          <code className="text-xs bg-blue-50 text-blue-800 px-2 py-1 rounded block break-all">
                            {rule.expression}
                          </code>
                        </div>
                      </div>
                    )}
                  </div>

                  {rule.policy_id && (
                    <p className="text-xs text-muted-foreground mt-2">
                      Linked to Policy ID: {rule.policy_id}
                    </p>
                  )}
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDeleteClick(rule.id, rule.name)}
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Rule</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{ruleToDelete?.name}"? This action cannot be undone.
              {deleteRule.isPending && (
                <span className="block mt-2 text-sm text-muted-foreground">
                  Note: Rules in use by policies cannot be deleted.
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deleteRule.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={deleteRule.isPending}
            >
              {deleteRule.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
