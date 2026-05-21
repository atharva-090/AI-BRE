import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Loader2 } from 'lucide-react';
import type { Policy } from '@/types';

interface DeletePolicyDialogProps {
  policy: Policy | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (policyId: number) => Promise<void>;
}

export const DeletePolicyDialog: React.FC<DeletePolicyDialogProps> = ({
  policy,
  open,
  onOpenChange,
  onConfirm,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirm = async () => {
    if (!policy) return;
    
    setIsDeleting(true);
    try {
      await onConfirm(policy.id);
      onOpenChange(false);
    } catch (error) {
      console.error('Failed to delete policy:', error);
      // Error handling is done in the parent component
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCancel = () => {
    if (!isDeleting) {
      onOpenChange(false);
    }
  };

  if (!policy) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <DialogTitle>Delete Policy</DialogTitle>
              <DialogDescription className="text-left">
                This action cannot be undone.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        
        <div className="py-4">
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to delete the following policy?
            </p>
            
            <div className="rounded-lg border p-3 bg-muted/50">
              <div className="font-medium">{policy.name}</div>
              {policy.description && (
                <div className="text-sm text-muted-foreground mt-1">
                  {policy.description}
                </div>
              )}
              <div className="text-xs text-muted-foreground mt-2">
                ID: {policy.id} • Status: {policy.status}
              </div>
            </div>
            
            <div className="text-sm text-muted-foreground bg-destructive/5 border border-destructive/20 rounded-lg p-3">
              <strong className="text-destructive">Warning:</strong> This will permanently delete:
              <ul className="mt-2 space-y-1 list-disc list-inside text-xs">
                <li>The policy and all its configurations</li>
                <li>All associated rules and connections</li>
                <li>All policy nodes and canvas data</li>
                <li>All rule-attribute relationships</li>
              </ul>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Deleting...
              </>
            ) : (
              'Delete Policy'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};