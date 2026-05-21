import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Button } from '../ui/button';
import { AlertCircle } from 'lucide-react';
import { OutputParameter } from '../../services/outputParameterService';

interface DeleteOutputParameterDialogProps {
  parameter: OutputParameter;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void>;
  checkUsage: (id: number) => Promise<{ usedInPolicies: number[] }>;
}

export default function DeleteOutputParameterDialog({
  parameter,
  open,
  onOpenChange,
  onConfirm,
  checkUsage,
}: DeleteOutputParameterDialogProps) {
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [usedInPolicies, setUsedInPolicies] = useState<number[]>([]);

  useEffect(() => {
    if (open) {
      setChecking(true);
      checkUsage(parameter.id)
        .then((result) => setUsedInPolicies(result.usedInPolicies))
        .catch(() => setUsedInPolicies([]))
        .finally(() => setChecking(false));
    }
  }, [open, parameter.id, checkUsage]);

  const handleConfirm = async () => {
    try {
      setLoading(true);
      await onConfirm();
    } finally {
      setLoading(false);
    }
  };

  const hasUsage = usedInPolicies.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Delete Output Parameter</DialogTitle>
        </DialogHeader>

        <div className="py-4">
          {checking ? (
            <div className="text-center py-4">
              <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
              <p className="text-sm text-gray-600 mt-2">Checking usage...</p>
            </div>
          ) : (
            <>
              {hasUsage ? (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-medium text-yellow-800">
                        Parameter is in use
                      </h3>
                      <p className="text-sm text-yellow-700 mt-1">
                        This parameter is currently used in {usedInPolicies.length} {usedInPolicies.length === 1 ? 'policy' : 'policies'}.
                        Deleting it will remove it from all policies and their end node configurations.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                  <p className="text-sm text-blue-700">
                    This parameter is not currently used in any policies and can be safely deleted.
                  </p>
                </div>
              )}

              <p className="text-sm text-gray-700">
                Are you sure you want to delete the output parameter{' '}
                <span className="font-semibold">{parameter.name}</span>?
                {hasUsage && ' This action cannot be undone.'}
              </p>
            </>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading || checking}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={loading || checking}
          >
            {loading ? 'Deleting...' : 'Delete Parameter'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
