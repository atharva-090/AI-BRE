import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { AlertCircle } from 'lucide-react';
import FormulaBuilder from './FormulaBuilder';

interface SimpleOutputConfigProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  policyId: number;
  nodeId: string;
}

interface OutputParameter {
  id: number;
  name: string;
  data_type: string;
  parameter_name?: string;
}

interface Attribute {
  id: number;
  name: string;
  category_name: string;
  full_name: string;
  data_type: string;
}

export default function SimpleOutputConfig({
  open,
  onOpenChange,
  policyId,
  nodeId
}: SimpleOutputConfigProps) {
  const [loading, setLoading] = useState(true);
  const [outputParameters, setOutputParameters] = useState<OutputParameter[]>([]);
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  
  const [outputType, setOutputType] = useState<'static' | 'dynamic'>('static');
  const [selectedField, setSelectedField] = useState('');
  const [staticValue, setStaticValue] = useState('');
  const [dynamicFormula, setDynamicFormula] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      loadData();
    }
  }, [open, policyId]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Fetch output parameters
      const paramsRes = await fetch(`http://localhost:3000/policies/${policyId}/output-parameters`);
      if (!paramsRes.ok) throw new Error('Failed to fetch output parameters');
      const params = await paramsRes.json();
      setOutputParameters(params);
      
      // Fetch attributes
      const attrsRes = await fetch(`http://localhost:3000/policies/${policyId}/attributes`);
      if (!attrsRes.ok) throw new Error('Failed to fetch attributes');
      const attrs = await attrsRes.json();
      setAttributes(attrs);
      
    } catch (err) {
      console.error('Error loading data:', err);
      setError('Failed to load configuration data');
    } finally {
      setLoading(false);
    }
  };

  const validateFormula = (formula: string): string | null => {
    if (!formula.trim()) return 'Formula cannot be empty';
    
    // Check balanced parentheses
    const openCount = (formula.match(/\(/g) || []).length;
    const closeCount = (formula.match(/\)/g) || []).length;
    if (openCount !== closeCount) return 'Parentheses are not balanced';
    
    // Check no consecutive operators
    if (/[+\-*\/%]{2,}/.test(formula)) return 'Cannot have consecutive operators';
    
    // Check doesn't start/end with operator
    if (/^[+\-*\/%]/.test(formula.trim())) return 'Formula cannot start with an operator';
    if (/[+\-*\/%]$/.test(formula.trim())) return 'Formula cannot end with an operator';
    
    // Check has at least one operand
    if (!/[a-zA-Z0-9_{}]/.test(formula)) return 'Formula must contain at least one value or attribute';
    
    return null;
  };

  const handleSave = () => {
    setError('');
    
    if (!selectedField) {
      setError('Please select an output field');
      return;
    }
    
    if (outputType === 'static' && !staticValue.trim()) {
      setError('Please enter a value');
      return;
    }
    
    if (outputType === 'dynamic') {
      const validationError = validateFormula(dynamicFormula);
      if (validationError) {
        setError(validationError);
        return;
      }
    }
    
    // TODO: Save to backend
    console.log('Saving output configuration:', {
      nodeId,
      field: selectedField,
      type: outputType,
      value: outputType === 'static' ? staticValue : dynamicFormula
    });
    
    // Show success message
    alert('Output configuration saved successfully!');
    onOpenChange(false);
  };

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <p className="ml-3 text-gray-600">Loading...</p>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Configure Output</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Warning if no output parameters */}
          {outputParameters.length === 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-yellow-800">
                <p className="font-medium">No output parameters configured</p>
                <p className="mt-1">Please configure output parameters for this policy first using the "Policy Output Parameters" button.</p>
              </div>
            </div>
          )}

          {/* Output Type */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Output Type
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  checked={outputType === 'static'}
                  onChange={() => setOutputType('static')}
                  className="w-4 h-4 text-blue-600"
                />
                <span className="text-sm">Static Value</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  checked={outputType === 'dynamic'}
                  onChange={() => setOutputType('dynamic')}
                  className="w-4 h-4 text-blue-600"
                />
                <span className="text-sm">Dynamic Formula</span>
              </label>
            </div>
          </div>

          {/* Field Selection */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">
              Field Name <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedField}
              onChange={(e) => setSelectedField(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={outputParameters.length === 0}
            >
              <option value="">Select field...</option>
              {outputParameters.map(param => (
                <option key={param.id} value={param.parameter_name || param.name}>
                  {param.parameter_name || param.name} ({param.data_type})
                </option>
              ))}
            </select>
          </div>

          {/* Static Value */}
          {outputType === 'static' && (
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">
                Value <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={staticValue}
                onChange={(e) => setStaticValue(e.target.value)}
                placeholder="Enter value..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                Enter a static value for this output field
              </p>
            </div>
          )}

          {/* Dynamic Formula */}
          {outputType === 'dynamic' && (
            <>
              {attributes.length === 0 ? (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
                  No attributes available. Add rules with attributes to this policy to use dynamic formulas.
                </div>
              ) : (
                <FormulaBuilder
                  attributes={attributes}
                  value={dynamicFormula}
                  onChange={setDynamicFormula}
                />
              )}
            </>
          )}

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-800">
              {error}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={outputParameters.length === 0}>
            Save Output
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
