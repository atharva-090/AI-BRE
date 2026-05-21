import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { PlayCircle, X, AlertCircle, Loader2 } from 'lucide-react';

interface Attribute {
  id: number;
  name: string;
  category_name: string;
  full_name: string;
  data_type: string;
}

interface TestPolicyDialogProps {
  isOpen: boolean;
  onClose: () => void;
  policyId: number;
  policyName: string;
}

export const TestPolicyDialog: React.FC<TestPolicyDialogProps> = ({
  isOpen,
  onClose,
  policyId,
  policyName,
}) => {
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  const [inputValues, setInputValues] = useState<{ [key: string]: string }>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    if (isOpen) {
      loadAttributes();
    }
  }, [isOpen, policyId]);

  const loadAttributes = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`http://localhost:3000/policies/${policyId}/attributes`);
      const data = await response.json();
      setAttributes(data);

      // Initialize input values
      const initialValues: { [key: string]: string } = {};
      data.forEach((attr: Attribute) => {
        initialValues[attr.full_name] = '';
      });
      setInputValues(initialValues);
      setErrors({});
    } catch (error) {
      console.error('Error loading attributes:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (fullName: string, value: string) => {
    setInputValues(prev => ({ ...prev, [fullName]: value }));
    // Clear error for this field
    if (errors[fullName]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[fullName];
        return newErrors;
      });
    }
  };

  const validateInputs = (): boolean => {
    const newErrors: { [key: string]: string } = {};
    let isValid = true;

    attributes.forEach(attr => {
      const value = inputValues[attr.full_name];

      // Check if field is empty
      if (!value || value.trim() === '') {
        newErrors[attr.full_name] = 'This field is required';
        isValid = false;
        return;
      }

      // Validate based on data type
      if (attr.data_type === 'number' || attr.data_type === 'integer') {
        if (isNaN(Number(value))) {
          newErrors[attr.full_name] = 'Must be a valid number';
          isValid = false;
        }
      } else if (attr.data_type === 'boolean') {
        const lowerValue = value.toLowerCase();
        if (lowerValue !== 'true' && lowerValue !== 'false' && lowerValue !== '1' && lowerValue !== '0') {
          newErrors[attr.full_name] = 'Must be true or false';
          isValid = false;
        }
      }
    });

    setErrors(newErrors);
    return isValid;
  };

  const handleTest = async () => {
    // Validate all inputs
    if (!validateInputs()) {
      return;
    }

    setIsTesting(true);
    try {
      // Convert input values to appropriate types
      const inputData: { [key: string]: any } = {};

      attributes.forEach(attr => {
        const value = inputValues[attr.full_name];

        if (attr.data_type === 'number' || attr.data_type === 'integer') {
          inputData[attr.full_name] = Number(value);
        } else if (attr.data_type === 'boolean') {
          const lowerValue = value.toLowerCase();
          inputData[attr.full_name] = lowerValue === 'true' || lowerValue === '1';
        } else {
          inputData[attr.full_name] = value;
        }
      });

      // Send to n8n webhook
      const response = await fetch('http://localhost:5678/webhook/cf794e1e-0e78-425b-8c24-b93884f8b602', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          policy_id: policyId,
          input_data: inputData,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      let result = await response.json();
      console.log('Test result:', result);

      // Handle if result is an array (n8n returns array)
      if (Array.isArray(result) && result.length > 0) {
        result = result[0];
      }

      // Store result globally for canvas to access
      (window as any).__testResult = result;

      // Trigger custom event to notify canvas
      window.dispatchEvent(new CustomEvent('policyTestComplete', { detail: result }));

      // Close dialog
      onClose();

    } catch (error) {
      console.error('Error testing policy:', error);
      alert('Failed to test policy: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setIsTesting(false);
    }
  };

  const getInputType = (dataType: string): string => {
    if (dataType === 'number' || dataType === 'integer') {
      return 'number';
    }
    return 'text';
  };

  const getPlaceholder = (attr: Attribute): string => {
    if (attr.data_type === 'number' || attr.data_type === 'integer') {
      return 'Enter a number...';
    } else if (attr.data_type === 'boolean') {
      return 'true or false';
    } else if (attr.data_type === 'string') {
      return 'Enter text...';
    }
    return 'Enter value...';
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-2xl">
            <PlayCircle className="h-6 w-6 text-green-500" />
            Test Policy
          </DialogTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Testing: <span className="font-semibold text-foreground">{policyName}</span>
          </p>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <ScrollArea className="max-h-[calc(90vh-200px)] pr-4">
              <div className="space-y-4">
                {attributes.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <AlertCircle className="h-12 w-12 mx-auto mb-3 text-yellow-500" />
                    <p className="font-medium">No attributes found</p>
                    <p className="text-sm">This policy doesn't use any attributes.</p>
                  </div>
                ) : (
                  <>
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                      <p className="text-sm text-blue-800">
                        <strong>Instructions:</strong> Fill in all the fields below with test values.
                        These values will be used to execute the policy rules.
                      </p>
                    </div>

                    {/* Group attributes by category */}
                    {Array.from(new Set(attributes.map(a => a.category_name))).map(category => (
                      <div key={category} className="space-y-3">
                        <h3 className="font-semibold text-lg text-gray-900 border-b pb-2">
                          {category}
                        </h3>
                        <div className="space-y-3 pl-2">
                          {attributes
                            .filter(attr => attr.category_name === category)
                            .map(attr => (
                              <div key={attr.id} className="space-y-2">
                                <Label htmlFor={attr.full_name} className="flex items-center gap-2">
                                  <span className="font-medium">{attr.name}</span>
                                  <span className="text-xs text-muted-foreground">
                                    ({attr.data_type})
                                  </span>
                                  <span className="text-red-500">*</span>
                                </Label>
                                <Input
                                  id={attr.full_name}
                                  type={getInputType(attr.data_type)}
                                  value={inputValues[attr.full_name] || ''}
                                  onChange={(e) => handleInputChange(attr.full_name, e.target.value)}
                                  placeholder={getPlaceholder(attr)}
                                  className={errors[attr.full_name] ? 'border-red-500' : ''}
                                />
                                {errors[attr.full_name] && (
                                  <p className="text-xs text-red-600 flex items-center gap-1">
                                    <AlertCircle className="h-3 w-3" />
                                    {errors[attr.full_name]}
                                  </p>
                                )}
                                <p className="text-xs text-muted-foreground">
                                  Full name: <code className="bg-gray-100 px-1 py-0.5 rounded">{attr.full_name}</code>
                                </p>
                              </div>
                            ))}
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </ScrollArea>

            {/* Footer */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button
                variant="outline"
                onClick={onClose}
                disabled={isTesting}
                className="gap-2"
              >
                <X className="h-4 w-4" />
                Cancel
              </Button>
              <Button
                onClick={handleTest}
                disabled={isLoading || isTesting || attributes.length === 0}
                className="gap-2 bg-green-600 hover:bg-green-700"
              >
                {isTesting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Testing...
                  </>
                ) : (
                  <>
                    <PlayCircle className="h-4 w-4" />
                    Run Test
                  </>
                )}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
