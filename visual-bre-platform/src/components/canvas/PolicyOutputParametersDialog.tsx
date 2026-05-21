import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { useToast } from '../../hooks/useToast';
import { 
  policyOutputParameterService,
  type OutputParameter
} from '../../services/policyOutputParameterService';

interface PolicyOutputParametersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  policyId: number;
  currentNodes?: any[]; // Current canvas nodes to check usage
}

export default function PolicyOutputParametersDialog({
  open,
  onOpenChange,
  policyId,
  currentNodes = [],
}: PolicyOutputParametersDialogProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [allParameters, setAllParameters] = useState<OutputParameter[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [initialSelectedIds, setInitialSelectedIds] = useState<number[]>([]);
  const [usedParameterNames, setUsedParameterNames] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (open) {
      loadData();
    }
  }, [open, policyId]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Fetch all available output parameters
      const allParams = await policyOutputParameterService.getAllOutputParameters(true);
      setAllParameters(allParams);
      
      // Fetch currently selected parameters for this policy
      const policyParams = await policyOutputParameterService.getPolicyOutputParameters(policyId);
      const selectedParamIds = policyParams.map(pp => pp.output_parameter_id);
      setSelectedIds(selectedParamIds);
      setInitialSelectedIds(selectedParamIds);
      
      // Fetch parameters that are actually used in end node configurations
      const usedParamNames = await policyOutputParameterService.getUsedOutputParameters(policyId);
      console.log('=== USED PARAMETERS DEBUG ===');
      console.log('Policy ID:', policyId);
      console.log('Used parameter names:', usedParamNames);
      console.log('Used parameter names type:', typeof usedParamNames);
      console.log('Is array:', Array.isArray(usedParamNames));
      console.log('Length:', usedParamNames?.length);
      setUsedParameterNames(new Set(usedParamNames));
      console.log('Set created:', usedParameterNames);
      console.log('=== END DEBUG ===');
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to load output parameters',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = (id: number) => {
    const param = allParameters.find(p => p.id === id);
    
    console.log('=== TOGGLE DEBUG ===');
    console.log('Toggling parameter:', param);
    console.log('Used parameter names Set:', usedParameterNames);
    console.log('Set size:', usedParameterNames.size);
    console.log('Set contents:', Array.from(usedParameterNames));
    console.log('Checking if used:', param?.name, 'in set:', usedParameterNames.has(param?.name || ''));
    console.log('=== END TOGGLE DEBUG ===');
    
    // Check if this parameter is used in any end node
    if (param && usedParameterNames.has(param.name)) {
      console.log('BLOCKING DESELECTION for:', param.name);
      toast({
        title: 'Cannot deselect',
        description: `"${param.name}" is currently used in one or more end nodes. Remove it from all end nodes first.`,
        variant: 'destructive',
      });
      return;
    }
    
    console.log('ALLOWING TOGGLE for:', param?.name);
    
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await policyOutputParameterService.savePolicyOutputParameters(policyId, selectedIds);
      
      toast({
        title: 'Success',
        description: `${selectedIds.length} output parameters configured for this policy`,
      });
      
      setInitialSelectedIds(selectedIds);
      onOpenChange(false);
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to save output parameters',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const selectedParameters = allParameters.filter(p => selectedIds.includes(p.id));
  const hasChanges = JSON.stringify(selectedIds.sort()) !== JSON.stringify(initialSelectedIds.sort());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Policy Output Parameters</DialogTitle>
          <p className="text-sm text-gray-600 mt-1">
            Select which output parameters can be used in this policy's end nodes
          </p>
          {usedParameterNames.size > 0 && (
            <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-xs text-green-800">
                <span className="font-semibold">ℹ️ Note:</span> Parameters marked as "IN USE" are currently configured in end nodes and cannot be deselected. Remove them from all end nodes first to deselect.
              </p>
            </div>
          )}
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <div className="flex-1 overflow-hidden flex flex-col gap-4">
            {/* Multi-select dropdown area */}
            <div className="border border-gray-200 rounded-lg p-3 bg-gray-50">
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Available Output Parameters
              </label>
              <div className="max-h-48 overflow-y-auto space-y-1 bg-white rounded border border-gray-200 p-2">
                {allParameters.length === 0 ? (
                  <p className="text-sm text-gray-500 text-center py-4">
                    No output parameters available. Create some first.
                  </p>
                ) : (
                  allParameters.map(param => {
                    const isUsed = usedParameterNames.has(param.name);
                    const isSelected = selectedIds.includes(param.id);
                    
                    return (
                      <label
                        key={param.id}
                        className={`flex items-center gap-3 p-2 rounded transition-colors ${
                          isUsed
                            ? 'bg-green-50 border border-green-200 cursor-not-allowed'
                            : isSelected 
                              ? 'bg-blue-50 hover:bg-blue-100 cursor-pointer' 
                              : 'hover:bg-gray-50 cursor-pointer'
                        }`}
                        title={isUsed ? 'Used in end nodes - cannot be deselected' : ''}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggle(param.id)}
                          disabled={isUsed}
                          className={`w-4 h-4 rounded focus:ring-2 focus:ring-blue-500 focus:ring-offset-0 ${
                            isUsed
                              ? 'text-green-600 bg-green-100 border-2 border-green-400 cursor-not-allowed'
                              : 'text-blue-600 bg-white border-2 border-gray-300 cursor-pointer'
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`text-sm font-medium ${isUsed ? 'text-green-900' : 'text-gray-900'}`}>
                              {param.name}
                            </span>
                            <span className={`text-xs px-2 py-0.5 rounded ${
                              isUsed 
                                ? 'bg-green-100 text-green-700' 
                                : 'bg-blue-100 text-blue-700'
                            }`}>
                              {param.data_type}
                            </span>
                            {isUsed && (
                              <span className="text-xs px-2 py-0.5 bg-green-600 text-white rounded font-semibold">
                                IN USE
                              </span>
                            )}
                          </div>
                          {param.description && (
                            <p className="text-xs text-gray-500 truncate">{param.description}</p>
                          )}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* Selected parameters display */}
            <div className="border border-gray-200 rounded-lg p-3">
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Selected Parameters ({selectedParameters.length})
              </label>
              {selectedParameters.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  No parameters selected
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {selectedParameters.map(param => (
                    <div
                      key={param.id}
                      className="flex items-center justify-between p-2.5 bg-blue-50 border border-blue-200 rounded"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-gray-900">{param.name}</span>
                          <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded">
                            {param.data_type}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => handleToggle(param.id)}
                        className="ml-2 p-1 hover:bg-blue-100 rounded transition-colors"
                        title="Remove"
                      >
                        <X className="w-4 h-4 text-gray-600" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer with save button */}
        <div className="flex items-center justify-between pt-4 border-t">
          <div className="text-sm text-gray-600">
            {hasChanges && (
              <span className="text-orange-600 font-medium">Unsaved changes</span>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving || !hasChanges || loading}
            >
              {saving ? 'Saving...' : 'Save Parameters'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
