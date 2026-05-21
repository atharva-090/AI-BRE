import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle2, XCircle, Save } from 'lucide-react';
import { useCategories, useAttributes } from '@/hooks/useCategories';

interface DualConditionRulePanelProps {
  isOpen: boolean;
  onClose: () => void;
  nodeId: string;
  initialData?: {
    name?: string;
    passExpression?: string;
    failExpression?: string;
  };
  onSave: (nodeId: string, data: {
    name: string;
    passExpression: string;
    failExpression: string;
  }) => void;
}

const OPERATORS = [
  { value: '==', label: 'equals (==)' },
  { value: '!=', label: 'not equals (!=)' },
  { value: '>', label: 'greater than (>)' },
  { value: '<', label: 'less than (<)' },
  { value: '>=', label: 'greater or equal (>=)' },
  { value: '<=', label: 'less or equal (<=)' },
];

interface ConditionState {
  categoryId: number;
  attributeId: number;
  operator: string;
  value: string;
}

export const DualConditionRulePanel: React.FC<DualConditionRulePanelProps> = ({
  isOpen,
  onClose,
  nodeId,
  initialData,
  onSave,
}) => {
  const { data: categories = [] } = useCategories();
  const { data: allAttributes = [] } = useAttributes();

  const [ruleName, setRuleName] = useState('');
  
  // Pass condition state
  const [passCondition, setPassCondition] = useState<ConditionState>({
    categoryId: 0,
    attributeId: 0,
    operator: '>',
    value: '',
  });

  // Fail condition state
  const [failCondition, setFailCondition] = useState<ConditionState>({
    categoryId: 0,
    attributeId: 0,
    operator: '<',
    value: '',
  });

  // Load initial data
  useEffect(() => {
    if (isOpen && initialData) {
      setRuleName(initialData.name || '');
      // TODO: Parse expressions back into condition states if needed
    } else if (!isOpen) {
      // Reset on close
      setRuleName('');
      setPassCondition({ categoryId: 0, attributeId: 0, operator: '>', value: '' });
      setFailCondition({ categoryId: 0, attributeId: 0, operator: '<', value: '' });
    }
  }, [isOpen, initialData]);

  // Get attributes for selected categories
  const passAttributes = allAttributes.filter(attr => attr.category_id === passCondition.categoryId);
  const failAttributes = allAttributes.filter(attr => attr.category_id === failCondition.categoryId);

  // Build expression from condition
  const buildExpression = (condition: ConditionState): string => {
    if (!condition.categoryId || !condition.attributeId || !condition.value) {
      return '';
    }

    const category = categories.find(c => c.id === condition.categoryId);
    const attribute = allAttributes.find(a => a.id === condition.attributeId);

    if (!category || !attribute) return '';

    return `[${category.name}.${attribute.name}] ${condition.operator} ${condition.value}`;
  };

  const passExpression = buildExpression(passCondition);
  const failExpression = buildExpression(failCondition);

  const handleSave = async () => {
    if (!ruleName.trim()) {
      alert('Please enter a rule name');
      return;
    }

    if (!passExpression && !failExpression) {
      alert('Please configure at least one condition');
      return;
    }

    // Prepare rule data for n8n webhook
    const ruleData = {
      node_id: nodeId,
      rule_name: ruleName,
      pass_expression: passExpression,
      fail_expression: failExpression,
      attributes: [
        ...(passCondition.attributeId ? [{
          attribute_id: passCondition.attributeId,
          category_id: passCondition.categoryId,
          attribute_name: allAttributes.find(a => a.id === passCondition.attributeId)?.name || '',
          category_name: categories.find(c => c.id === passCondition.categoryId)?.name || '',
          full_name: `${categories.find(c => c.id === passCondition.categoryId)?.name}.${allAttributes.find(a => a.id === passCondition.attributeId)?.name}`,
        }] : []),
        ...(failCondition.attributeId && failCondition.attributeId !== passCondition.attributeId ? [{
          attribute_id: failCondition.attributeId,
          category_id: failCondition.categoryId,
          attribute_name: allAttributes.find(a => a.id === failCondition.attributeId)?.name || '',
          category_name: categories.find(c => c.id === failCondition.categoryId)?.name || '',
          full_name: `${categories.find(c => c.id === failCondition.categoryId)?.name}.${allAttributes.find(a => a.id === failCondition.attributeId)?.name}`,
        }] : []),
      ],
      timestamp: new Date().toISOString(),
    };

    // Send to n8n webhook via db-proxy
    try {
      const response = await fetch('http://localhost:3000/rules/sync-to-n8n', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ruleData }),
      });

      if (!response.ok) {
        console.error('Failed to sync rule to n8n:', await response.text());
        // Continue anyway - don't block the save
      } else {
        const result = await response.json();
        console.log('✅ Rule synced to n8n:', result);
      }
    } catch (error) {
      console.error('Error syncing rule to n8n:', error);
      // Continue anyway - don't block the save
    }

    // Save to canvas
    onSave(nodeId, {
      name: ruleName,
      passExpression,
      failExpression,
    });

    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Configure Rule Conditions</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-6 py-4">
          {/* Rule Name */}
          <div>
            <Label htmlFor="ruleName">Rule Name</Label>
            <Input
              id="ruleName"
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="e.g., Credit Score Check"
              className="mt-1"
            />
          </div>

          {/* Side-by-Side Conditions */}
          <div className="grid grid-cols-2 gap-6">
            {/* PASS CONDITION */}
            <div className="border-2 border-green-200 rounded-lg p-4 bg-green-50/50">
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <h3 className="font-semibold text-green-900">Pass Condition</h3>
              </div>

              <div className="space-y-4">
                <div>
                  <Label>Category</Label>
                  <Select
                    value={passCondition.categoryId.toString()}
                    onValueChange={(value) =>
                      setPassCondition({ ...passCondition, categoryId: parseInt(value), attributeId: 0 })
                    }
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id.toString()}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Attribute</Label>
                  <Select
                    value={passCondition.attributeId.toString()}
                    onValueChange={(value) =>
                      setPassCondition({ ...passCondition, attributeId: parseInt(value) })
                    }
                    disabled={!passCondition.categoryId}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select attribute" />
                    </SelectTrigger>
                    <SelectContent>
                      {passAttributes.map((attr) => (
                        <SelectItem key={attr.id} value={attr.id.toString()}>
                          {attr.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label>Operator</Label>
                    <Select
                      value={passCondition.operator}
                      onValueChange={(value) =>
                        setPassCondition({ ...passCondition, operator: value })
                      }
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {OPERATORS.map((op) => (
                          <SelectItem key={op.value} value={op.value}>
                            {op.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Value</Label>
                    <Input
                      value={passCondition.value}
                      onChange={(e) =>
                        setPassCondition({ ...passCondition, value: e.target.value })
                      }
                      placeholder="e.g., 600"
                      className="mt-1"
                    />
                  </div>
                </div>

                {passExpression && (
                  <div className="mt-3 p-3 bg-white rounded border border-green-300">
                    <Label className="text-xs text-green-700">Preview:</Label>
                    <code className="text-sm text-green-900 font-mono block mt-1">
                      {passExpression}
                    </code>
                  </div>
                )}
              </div>
            </div>

            {/* FAIL CONDITION */}
            <div className="border-2 border-red-200 rounded-lg p-4 bg-red-50/50">
              <div className="flex items-center gap-2 mb-4">
                <XCircle className="h-5 w-5 text-red-600" />
                <h3 className="font-semibold text-red-900">Fail Condition</h3>
              </div>

              <div className="space-y-4">
                <div>
                  <Label>Category</Label>
                  <Select
                    value={failCondition.categoryId.toString()}
                    onValueChange={(value) =>
                      setFailCondition({ ...failCondition, categoryId: parseInt(value), attributeId: 0 })
                    }
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id.toString()}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Attribute</Label>
                  <Select
                    value={failCondition.attributeId.toString()}
                    onValueChange={(value) =>
                      setFailCondition({ ...failCondition, attributeId: parseInt(value) })
                    }
                    disabled={!failCondition.categoryId}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select attribute" />
                    </SelectTrigger>
                    <SelectContent>
                      {failAttributes.map((attr) => (
                        <SelectItem key={attr.id} value={attr.id.toString()}>
                          {attr.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label>Operator</Label>
                    <Select
                      value={failCondition.operator}
                      onValueChange={(value) =>
                        setFailCondition({ ...failCondition, operator: value })
                      }
                    >
                      <SelectTrigger className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {OPERATORS.map((op) => (
                          <SelectItem key={op.value} value={op.value}>
                            {op.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Value</Label>
                    <Input
                      value={failCondition.value}
                      onChange={(e) =>
                        setFailCondition({ ...failCondition, value: e.target.value })
                      }
                      placeholder="e.g., 400"
                      className="mt-1"
                    />
                  </div>
                </div>

                {failExpression && (
                  <div className="mt-3 p-3 bg-white rounded border border-red-300">
                    <Label className="text-xs text-red-700">Preview:</Label>
                    <code className="text-sm text-red-900 font-mono block mt-1">
                      {failExpression}
                    </code>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Not Sure Info */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex items-center gap-2 text-amber-900">
              <span className="text-sm font-medium">ℹ️ Not Sure Path:</span>
              <span className="text-sm">
                Automatically taken when both Pass and Fail conditions are FALSE
              </span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} className="gap-2">
            <Save className="h-4 w-4" />
            Save Rule
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
