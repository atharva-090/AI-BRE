import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';

import { Plus, Trash2, Settings, CheckCircle2, XCircle } from 'lucide-react';
import { useCategories, useAttributes } from '@/hooks/useCategories';
import { useRule } from '@/hooks/useRules';

interface RuleConfigDialogProps {
  isOpen: boolean;
  onClose: () => void;
  nodeId: string;
  ruleId?: number | null;
  onSave: (nodeId: string, data: { 
    name: string; 
    passExpression: string; 
    failExpression: string;
    description?: string;
  }) => void;
}

// Extended operators including brackets
const OPERATORS = [
  { value: '==', label: '==' },
  { value: '!=', label: '!=' },
  { value: '>', label: '>' },
  { value: '<', label: '<' },
  { value: '>=', label: '>=' },
  { value: '<=', label: '<=' },
  { value: 'AND', label: 'AND' },
  { value: 'OR', label: 'OR' },
  { value: '(', label: '(' },
  { value: ')', label: ')' },
];

interface RuleComponent {
  id: string;
  type: 'condition' | 'operator' | 'bracket';
  categoryId?: number;
  categoryName?: string;
  attributeId?: number;
  attributeName?: string;
  operator?: string;
  value?: string;
  operatorValue?: string;
}

export const RuleConfigDialog: React.FC<RuleConfigDialogProps> = ({
  isOpen,
  onClose,
  nodeId,
  ruleId = null,
  onSave,
}) => {
  const { data: categories = [] } = useCategories();
  const { data: allAttributes = [] } = useAttributes();
  const { data: existingRule, isLoading: isLoadingRule, error: ruleError } = useRule(ruleId);
  
  // Rule name and description state
  const [ruleName, setRuleName] = useState<string>('');
  const [ruleDescription, setRuleDescription] = useState<string>('');
  
  // Pass/Fail toggle state
  const [activeTab, setActiveTab] = useState<'pass' | 'fail'>('pass');
  
  // Current selection state
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(0);
  const [selectedAttributeId, setSelectedAttributeId] = useState<number>(0);
  const [selectedOperator, setSelectedOperator] = useState<string>('');
  const [inputValue, setInputValue] = useState<string>('');
  
  // Separate rule components for Pass and Fail
  const [passComponents, setPassComponents] = useState<RuleComponent[]>([]);
  const [failComponents, setFailComponents] = useState<RuleComponent[]>([]);
  
  // Get current components based on active tab
  const ruleComponents = activeTab === 'pass' ? passComponents : failComponents;
  const setRuleComponents = activeTab === 'pass' ? setPassComponents : setFailComponents;
  
  // Get attributes for selected category
  const categoryAttributes = allAttributes.filter(attr => attr.category_id === selectedCategoryId);
  
  // Reset form when dialog opens/closes and load existing rule data
  useEffect(() => {
    if (isOpen) {
      if (existingRule) {
        // Load existing rule data
        setRuleName(existingRule.name);
        setRuleDescription(existingRule.description || '');
        
        // Load pass expression
        if (existingRule.pass_expression) {
          const passRuleComponent: RuleComponent = {
            id: `existing-pass-${existingRule.id}`,
            type: 'condition',
            operatorValue: existingRule.pass_expression,
          };
          setPassComponents([passRuleComponent]);
        }
        
        // Load fail expression
        if (existingRule.fail_expression) {
          const failRuleComponent: RuleComponent = {
            id: `existing-fail-${existingRule.id}`,
            type: 'condition',
            operatorValue: existingRule.fail_expression,
          };
          setFailComponents([failRuleComponent]);
        }
        
        // Backward compatibility - single expression
        if (!existingRule.pass_expression && !existingRule.fail_expression && existingRule.expression) {
          const existingRuleComponent: RuleComponent = {
            id: `existing-rule-${existingRule.id}`,
            type: 'condition',
            operatorValue: existingRule.expression,
          };
          setPassComponents([existingRuleComponent]);
        }
      } else {
        // Reset to empty for new rules
        setRuleName('');
        setRuleDescription('');
      }
    } else {
      resetForm();
    }
  }, [isOpen, existingRule]);
  
  const resetForm = () => {
    setRuleName('');
    setRuleDescription('');
    setActiveTab('pass');
    setSelectedCategoryId(0);
    setSelectedAttributeId(0);
    setSelectedOperator('');
    setInputValue('');
    setPassComponents([]);
    setFailComponents([]);
  };
  
  const resetCurrentSelection = () => {
    setSelectedCategoryId(0);
    setSelectedAttributeId(0);
    setSelectedOperator('');
    setInputValue('');
  };
  
  const canAddCondition = () => {
    return selectedCategoryId > 0 && selectedAttributeId > 0 && selectedOperator && inputValue.trim();
  };
  
  const canAddOperatorOrBracket = () => {
    return selectedOperator && (selectedOperator === 'AND' || selectedOperator === 'OR' || selectedOperator === '(' || selectedOperator === ')');
  };
  
  const addCondition = () => {
    if (!canAddCondition()) return;
    
    const category = categories.find(c => c.id === selectedCategoryId);
    const attribute = allAttributes.find(a => a.id === selectedAttributeId);
    
    if (!category || !attribute) return;
    
    const newComponent: RuleComponent = {
      id: `condition-${Date.now()}`,
      type: 'condition',
      categoryId: selectedCategoryId,
      categoryName: category.name,
      attributeId: selectedAttributeId,
      attributeName: attribute.name,
      operator: selectedOperator,
      value: inputValue,
    };
    
    setRuleComponents([...ruleComponents, newComponent]);
    resetCurrentSelection();
  };
  
  const addOperatorOrBracket = () => {
    if (!canAddOperatorOrBracket()) return;
    
    const newComponent: RuleComponent = {
      id: `${selectedOperator}-${Date.now()}`,
      type: selectedOperator === '(' || selectedOperator === ')' ? 'bracket' : 'operator',
      operatorValue: selectedOperator,
    };
    
    setRuleComponents([...ruleComponents, newComponent]);
    resetCurrentSelection();
  };
  
  const removeComponent = (componentId: string) => {
    setRuleComponents(ruleComponents.filter(c => c.id !== componentId));
  };
  
  const clearAllRules = () => {
    setRuleComponents([]);
    resetCurrentSelection();
  };
  
  const generateExpressionForComponents = (components: RuleComponent[]): string => {
    return components.map(component => {
      if (component.type === 'condition') {
        if (component.operatorValue && !component.categoryName) {
          return component.operatorValue;
        }
        return `[${component.categoryName}.${component.attributeName}] ${component.operator} ${component.value}`;
      } else if (component.type === 'operator' || component.type === 'bracket') {
        return component.operatorValue;
      }
      return '';
    }).join(' ');
  };

  const handleSave = () => {
    const passExpression = generateExpressionForComponents(passComponents);
    const failExpression = generateExpressionForComponents(failComponents);
    
    if (!ruleName.trim()) {
      alert('Please enter a rule name');
      return;
    }
    
    if (!passExpression.trim() && !failExpression.trim()) {
      alert('Please configure at least one condition (Pass or Fail)');
      return;
    }
    
    onSave(nodeId, {
      name: ruleName,
      passExpression,
      failExpression,
      description: ruleDescription,
    });
    onClose();
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Configure Rule Logic
          </DialogTitle>
          <DialogDescription>
            {existingRule 
              ? `Edit the rule "${existingRule.name}" or create a new rule expression.`
              : "Create a new rule by building conditions and logical operators."
            }
          </DialogDescription>
        </DialogHeader>
        
        <ScrollArea className="max-h-[60vh] pr-4">
          <div className="space-y-6">
            {/* Rule Builder Form */}
            <div className="space-y-4">
              <h3 className="font-medium">Build Rule Components</h3>
              
              {/* Rule Name Input */}
              <div className="space-y-2">
                <Label>Rule Name</Label>
                <Input
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder={isLoadingRule ? "Loading rule data..." : "Enter rule name..."}
                  disabled={isLoadingRule}
                  className="w-full"
                />
                {isLoadingRule && (
                  <p className="text-xs text-muted-foreground">Loading rule data...</p>
                )}
                {ruleError && (
                  <p className="text-xs text-red-500">Error loading rule: {ruleError.message}</p>
                )}
              </div>

              {/* Rule Description - Single Line */}
              <div className="space-y-2">
                <Label>Rule Description (Optional)</Label>
                <Input
                  value={ruleDescription}
                  onChange={(e) => setRuleDescription(e.target.value)}
                  placeholder="Enter a brief description for this rule..."
                  className="w-full"
                />
              </div>

              {/* Pass/Fail Toggle Buttons */}
              <div className="flex gap-2 p-1 bg-muted rounded-lg">
                <Button
                  type="button"
                  variant={activeTab === 'pass' ? 'default' : 'ghost'}
                  className={`flex-1 gap-2 ${activeTab === 'pass' ? 'bg-green-600 hover:bg-green-700 text-white' : ''}`}
                  onClick={() => setActiveTab('pass')}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Pass Condition
                </Button>
                <Button
                  type="button"
                  variant={activeTab === 'fail' ? 'default' : 'ghost'}
                  className={`flex-1 gap-2 ${activeTab === 'fail' ? 'bg-red-600 hover:bg-red-700 text-white' : ''}`}
                  onClick={() => setActiveTab('fail')}
                >
                  <XCircle className="h-4 w-4" />
                  Fail Condition
                </Button>
              </div>
              
              {/* Category and Attribute Selection - Side by Side */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select
                    value={selectedCategoryId.toString()}
                    onValueChange={(value) => {
                      setSelectedCategoryId(parseInt(value));
                      setSelectedAttributeId(0); // Reset attribute when category changes
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select category..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id.toString()}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label>Attribute</Label>
                  <Select
                    value={selectedAttributeId.toString()}
                    onValueChange={(value) => setSelectedAttributeId(parseInt(value))}
                    disabled={selectedCategoryId === 0}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select attribute..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categoryAttributes.map((attribute) => (
                        <SelectItem key={attribute.id} value={attribute.id.toString()}>
                          <div className="flex items-center gap-2">
                            <span>{attribute.name}</span>
                            <span className="text-xs text-muted-foreground">({attribute.data_type})</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              {/* Operator Selection */}
              <div className="space-y-2">
                <Label>Operator</Label>
                <Select
                  value={selectedOperator}
                  onValueChange={setSelectedOperator}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select operator..." />
                  </SelectTrigger>
                  <SelectContent>
                    {OPERATORS.map((operator) => (
                      <SelectItem key={operator.value} value={operator.value}>
                        {operator.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Value Input - only show for condition operators */}
              {selectedOperator && !['AND', 'OR', '(', ')'].includes(selectedOperator) && (
                <div className="space-y-2">
                  <Label>Value</Label>
                  <Input
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="Enter value..."
                  />
                </div>
              )}
              
              {/* Add Buttons */}
              <div className="flex gap-2">
                <Button
                  onClick={addCondition}
                  disabled={!canAddCondition()}
                  size="sm"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add Condition
                </Button>
                
                <Button
                  onClick={addOperatorOrBracket}
                  disabled={!canAddOperatorOrBracket()}
                  variant="outline"
                  size="sm"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add Operator/Bracket
                </Button>
              </div>
            </div>
            
            <Separator />
            
            {/* Rule Expression Display */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Rule Expression</h3>
                <Button
                  onClick={clearAllRules}
                  variant="outline"
                  size="sm"
                  disabled={ruleComponents.length === 0}
                >
                  Clear All
                </Button>
              </div>
              
              {/* Expression Preview */}
              <div className="p-4 bg-muted rounded-lg border min-h-[100px]">
                {ruleComponents.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    No rule components added yet. Use the form above to build your rule.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <code className="text-sm font-mono block">
                      {generateExpressionForComponents(ruleComponents)}
                    </code>
                    
                    {/* Component List */}
                    <div className="flex flex-wrap gap-2 mt-3">
                      {ruleComponents.map((component) => (
                        <div
                          key={component.id}
                          className={`flex items-center gap-1 border rounded px-2 py-1 text-xs ${
                            component.id.startsWith('existing-rule-') 
                              ? 'bg-blue-50 border-blue-200' 
                              : 'bg-background'
                          }`}
                        >
                          <span>
                            {component.type === 'condition'
                              ? component.operatorValue && !component.categoryName
                                ? component.operatorValue // Existing rule
                                : `${component.categoryName}.${component.attributeName} ${component.operator} ${component.value}` // New condition
                              : component.operatorValue // Operator or bracket
                            }
                          </span>
                          <Button
                            onClick={() => removeComponent(component.id)}
                            size="sm"
                            variant="ghost"
                            className="h-4 w-4 p-0 ml-1 text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </ScrollArea>
        
        {/* Dialog Footer */}
        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            onClick={handleSave}
            disabled={ruleComponents.length === 0}
          >
            Save Rule
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};