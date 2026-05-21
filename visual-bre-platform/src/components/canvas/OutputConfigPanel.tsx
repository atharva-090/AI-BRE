import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Plus, Trash2, ChevronDown, ChevronUp, Sparkles,
  GitBranch, Hash, Code2, Zap, Info
} from 'lucide-react';

interface RuleNode {
  node_id: string;
  name: string;
  pass_expression: string | null;
  fail_expression: string | null;
}

interface RulePathInfo {
  node_id: string;
  name: string;
  available_results: ('pass' | 'fail' | 'not-sure')[];
}

interface ExecutionPath {
  [ruleNodeId: string]: 'pass' | 'fail' | 'not-sure';
}

interface StaticOutput {
  field_name: string;
  value: string;
}

interface DynamicOutput {
  field_name: string;
  expression: string;
}

interface OutputSet {
  id: string;
  name: string;
  type: 'execution_path' | 'output_config';
  priority: number;
  // For execution path type
  execution_path?: ExecutionPath;
  output_name?: string;
  output_type?: 'static' | 'dynamic';
  output_value?: string;
  // For output config type
  static_outputs?: StaticOutput[];
  dynamic_outputs?: DynamicOutput[];
  description?: string;
}

interface OutputConfigPanelProps {
  isOpen: boolean;
  onClose: () => void;
  policyId: number;
  nodeId: string;
  nodeName: string;
}

interface ActualPath {
  [ruleNodeId: string]: 'pass' | 'fail' | 'not-sure';
}

interface OutputParameter {
  id: number;
  name: string;
  parameter_name?: string;
  data_type: string;
}

interface Attribute {
  id: number;
  name: string;
  category_name: string;
  full_name: string;
  data_type: string;
}

export const OutputConfigPanel: React.FC<OutputConfigPanelProps> = ({
  isOpen,
  onClose,
  policyId,
  nodeId,
  nodeName,
}) => {
  const [ruleNodes, setRuleNodes] = useState<RuleNode[]>([]);
  const [rulePathInfo, setRulePathInfo] = useState<RulePathInfo[]>([]);
  const [actualPaths, setActualPaths] = useState<ActualPath[]>([]);
  const [, setConnections] = useState<any[]>([]);
  const [outputSets, setOutputSets] = useState<OutputSet[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [expandedSections, setExpandedSections] = useState({
    endNode: true,
    paths: true,
  });
  const [expandedOutputSets, setExpandedOutputSets] = useState<{ [key: string]: boolean }>({});

  // New state for output parameters and attributes
  const [outputParameters, setOutputParameters] = useState<OutputParameter[]>([]);
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  
  // Validation errors state
  const [validationErrors, setValidationErrors] = useState<{ [setId: string]: { [outputIndex: number]: string } }>({});

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, policyId, nodeId]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      // Fetch output parameters
      const paramsRes = await fetch(`http://localhost:3000/policies/${policyId}/output-parameters`);
      const params = await paramsRes.json();
      setOutputParameters(params);

      // Fetch attributes
      const attrsRes = await fetch(`http://localhost:3000/policies/${policyId}/attributes`);
      const attrs = await attrsRes.json();
      setAttributes(attrs);

      const rulesRes = await fetch(`http://localhost:3000/policies/${policyId}/nodes/${nodeId}/rule-paths`);
      const allRules = await rulesRes.json();

      const connectionsRes = await fetch(`http://localhost:3000/policies/${policyId}/connections`);
      const connectionsData = await connectionsRes.json();
      setConnections(connectionsData);

      const pathInfo = analyzeRulePaths(nodeId, connectionsData, allRules);
      const paths = findAllActualPaths(nodeId, connectionsData, allRules);
      setActualPaths(paths);

      const reachableRules = allRules.filter((rule: RuleNode) =>
        pathInfo.some(info => info.node_id === rule.node_id)
      );

      setRuleNodes(reachableRules);
      setRulePathInfo(pathInfo);

      // Load existing configurations or create default
      const outputsRes = await fetch(`http://localhost:3000/policies/${policyId}/nodes/${nodeId}/outputs`);
      const existingOutputs = await outputsRes.json();

      if (existingOutputs.length > 0) {
        const converted = existingOutputs.map((output: any, idx: number) => {
          // Parse execution_path if it's a string
          let executionPath = {};
          if (output.execution_path) {
            executionPath = typeof output.execution_path === 'string'
              ? JSON.parse(output.execution_path)
              : output.execution_path;
          }

          // Parse output_value to extract static and dynamic outputs
          let staticOutputs: StaticOutput[] = [];
          let dynamicOutputs: DynamicOutput[] = [];
          
          if (output.output_value) {
            try {
              const parsedValue = typeof output.output_value === 'string'
                ? JSON.parse(output.output_value)
                : output.output_value;
              
              staticOutputs = parsedValue.static || [];
              dynamicOutputs = parsedValue.dynamic || [];
            } catch (e) {
              console.error('Error parsing output_value:', e);
            }
          }

          return {
            id: `set-${idx}`,
            name: output.output_name || `Output Set ${idx + 1}`,
            type: 'output_config' as const,
            priority: output.priority || idx + 1,
            execution_path: executionPath,
            output_name: output.output_name,
            output_type: output.output_type,
            output_value: output.output_value,
            static_outputs: staticOutputs,
            dynamic_outputs: dynamicOutputs,
            description: output.description || '',
          };
        });
        
        setOutputSets(converted);
        
        // Expand all loaded output sets
        const expanded: { [key: string]: boolean } = {};
        converted.forEach((set: OutputSet) => expanded[set.id] = true);
        setExpandedOutputSets(expanded);
      }
      // Don't create default empty output set - user must click "Configure Output" on a path
    } catch (error) {
      console.error('Error loading output configuration data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const analyzeRulePaths = (endNodeId: string, connections: any[], allRules: RuleNode[]): RulePathInfo[] => {
    const ruleHandles = new Map<string, Set<string>>();
    const visited = new Set<string>();

    const traverse = (currentNodeId: string) => {
      if (visited.has(currentNodeId)) return;
      visited.add(currentNodeId);

      const incomingConnections = connections.filter((conn: any) => conn.target_node_id === currentNodeId);

      for (const conn of incomingConnections) {
        const sourceNodeId = conn.source_node_id;
        const sourceHandle = conn.source_handle;

        if (sourceNodeId.includes('rule')) {
          if (!ruleHandles.has(sourceNodeId)) {
            ruleHandles.set(sourceNodeId, new Set());
          }
          if (sourceHandle) {
            ruleHandles.get(sourceNodeId)!.add(sourceHandle);
          }
        }
        traverse(sourceNodeId);
      }
    };

    traverse(endNodeId);

    return Array.from(ruleHandles.entries()).map(([ruleId, handles]) => {
      const rule = allRules.find(r => r.node_id === ruleId);
      return {
        node_id: ruleId,
        name: rule?.name || ruleId,
        available_results: Array.from(handles) as ('pass' | 'fail' | 'not-sure')[]
      };
    });
  };

  const findAllActualPaths = (endNodeId: string, connections: any[], _allRules: RuleNode[]): ActualPath[] => {
    const paths: ActualPath[] = [];
    const visited = new Set<string>();

    const traverse = (currentNodeId: string, currentPath: ActualPath, pathHistory: string[]) => {
      const pathKey = pathHistory.join('->');
      if (visited.has(pathKey)) return;

      if (currentNodeId === endNodeId) {
        paths.push({ ...currentPath });
        visited.add(pathKey);
        return;
      }

      const outgoing = connections.filter(c => c.source_node_id === currentNodeId);
      if (outgoing.length === 0) return;

      for (const conn of outgoing) {
        const newPath = { ...currentPath };
        const newHistory = [...pathHistory, `${currentNodeId}-${conn.source_handle || 'default'}-${conn.target_node_id}`];

        if (currentNodeId.includes('rule') && conn.source_handle) {
          newPath[currentNodeId] = conn.source_handle as any;
        }

        traverse(conn.target_node_id, newPath, newHistory);
      }
    };

    const startNodes = new Set(connections.filter(c => c.source_node_id.includes('start')).map(c => c.source_node_id));

    if (startNodes.size === 0) {
      const nodesLeadingToEnd = new Set<string>();
      const findLeadingNodes = (nodeId: string) => {
        const incoming = connections.filter(c => c.target_node_id === nodeId);
        for (const conn of incoming) {
          nodesLeadingToEnd.add(conn.source_node_id);
          findLeadingNodes(conn.source_node_id);
        }
      };
      findLeadingNodes(endNodeId);

      for (const nodeId of nodesLeadingToEnd) {
        if (nodeId.includes('rule')) {
          startNodes.add(nodeId);
        }
      }
    }

    for (const startNode of startNodes) {
      traverse(startNode, {}, []);
    }

    return paths;
  };

  const createEmptyOutputSet = (): OutputSet => ({
    id: `set-${Date.now()}`,
    name: `Output Set ${outputSets.length + 1}`,
    type: 'execution_path',
    priority: outputSets.length + 1,
    execution_path: {},
    output_name: '',
    output_type: 'static',
    output_value: '',
    static_outputs: [],
    dynamic_outputs: [],
    description: '',
  });

  const addOutputSet = () => {
    const newSet = createEmptyOutputSet();
    setOutputSets([...outputSets, newSet]);
    setExpandedOutputSets({ ...expandedOutputSets, [newSet.id]: true });
  };

  const addOutputSetFromPath = (path: ActualPath, pathNumber: number) => {
    const newSet: OutputSet = {
      id: `set-${Date.now()}`,
      name: `Path ${pathNumber} Output`,
      type: 'output_config',
      priority: outputSets.length + 1,
      execution_path: path,
      output_name: '',
      output_type: 'static',
      output_value: '',
      static_outputs: [],
      dynamic_outputs: [],
      description: '',
    };
    setOutputSets([...outputSets, newSet]);
    setExpandedOutputSets({ ...expandedOutputSets, [newSet.id]: true });

    // Scroll to the new output set
    setTimeout(() => {
      const element = document.getElementById(`output-set-${newSet.id}`);
      element?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 100);
  };

  const removeOutputSet = (id: string) => {
    setOutputSets(outputSets.filter(set => set.id !== id));
    const newExpanded = { ...expandedOutputSets };
    delete newExpanded[id];
    setExpandedOutputSets(newExpanded);
  };

  const updateOutputSet = (id: string, updates: Partial<OutputSet>) => {
    setOutputSets(outputSets.map(set => set.id === id ? { ...set, ...updates } : set));
  };

  const toggleOutputSet = (id: string) => {
    setExpandedOutputSets({ ...expandedOutputSets, [id]: !expandedOutputSets[id] });
  };

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections({ ...expandedSections, [section]: !expandedSections[section] });
  };

  const addStaticOutput = (setId: string) => {
    const set = outputSets.find(s => s.id === setId);
    if (!set) return;
    const newOutput: StaticOutput = { field_name: '', value: '' };
    updateOutputSet(setId, { static_outputs: [...(set.static_outputs || []), newOutput] });
  };

  const removeStaticOutput = (setId: string, index: number) => {
    const set = outputSets.find(s => s.id === setId);
    if (!set) return;
    const updated = [...(set.static_outputs || [])];
    updated.splice(index, 1);
    updateOutputSet(setId, { static_outputs: updated });
  };

  const updateStaticOutput = (setId: string, index: number, field: keyof StaticOutput, value: string) => {
    const set = outputSets.find(s => s.id === setId);
    if (!set) return;
    const updated = [...(set.static_outputs || [])];
    updated[index] = { ...updated[index], [field]: value };
    updateOutputSet(setId, { static_outputs: updated });
  };

  const addDynamicOutput = (setId: string) => {
    const set = outputSets.find(s => s.id === setId);
    if (!set) return;
    const newOutput: DynamicOutput = { field_name: '', expression: '' };
    updateOutputSet(setId, { dynamic_outputs: [...(set.dynamic_outputs || []), newOutput] });
  };

  const removeDynamicOutput = (setId: string, index: number) => {
    const set = outputSets.find(s => s.id === setId);
    if (!set) return;
    const updated = [...(set.dynamic_outputs || [])];
    updated.splice(index, 1);
    updateOutputSet(setId, { dynamic_outputs: updated });
  };

  const updateDynamicOutput = (setId: string, index: number, field: keyof DynamicOutput, value: string) => {
    const set = outputSets.find(s => s.id === setId);
    if (!set) return;
    const updated = [...(set.dynamic_outputs || [])];
    updated[index] = { ...updated[index], [field]: value };
    updateOutputSet(setId, { dynamic_outputs: updated });
    
    // Clear validation error for this field when it's updated
    if (field === 'expression') {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        if (newErrors[setId]) {
          delete newErrors[setId][index];
          if (Object.keys(newErrors[setId]).length === 0) {
            delete newErrors[setId];
          }
        }
        return newErrors;
      });
    }
  };

  const updatePathForRule = (setId: string, ruleNodeId: string, result: string) => {
    const set = outputSets.find(s => s.id === setId);
    if (!set) return;
    const newPath = { ...(set.execution_path || {}) };

    if (result === 'any') {
      delete newPath[ruleNodeId];
    } else {
      newPath[ruleNodeId] = result as 'pass' | 'fail' | 'not-sure';
    }

    updateOutputSet(setId, { execution_path: newPath });
  };

  const isResultValid = (setId: string, ruleNodeId: string, result: 'pass' | 'fail' | 'not-sure'): boolean => {
    const set = outputSets.find(s => s.id === setId);
    if (!set) return false;

    const hypotheticalPath = { ...(set.execution_path || {}), [ruleNodeId]: result };
    const selectedRules = Object.entries(hypotheticalPath).filter(([_, value]) =>
      value === 'pass' || value === 'fail' || value === 'not-sure'
    );

    if (selectedRules.length === 0) return true;

    return actualPaths.some(actualPath => {
      return selectedRules.every(([selectedRuleId, selectedResult]) => {
        return actualPath[selectedRuleId] === selectedResult;
      });
    });
  };

  // Helper function to get already selected fields in an output set
  const getSelectedFieldsInSet = (setId: string): string[] => {
    const set = outputSets.find(s => s.id === setId);
    if (!set) return [];
    
    const staticFields = (set.static_outputs || []).map(o => o.field_name).filter(Boolean);
    const dynamicFields = (set.dynamic_outputs || []).map(o => o.field_name).filter(Boolean);
    
    return [...staticFields, ...dynamicFields];
  };

  // Helper function to validate dynamic formula
  const validateFormula = (expression: string): { isValid: boolean; error?: string } => {
    if (!expression || !expression.trim()) {
      return { isValid: false, error: 'Formula cannot be empty' };
    }

    const trimmedExpr = expression.trim();

    // Check for balanced braces
    const openBraces = (trimmedExpr.match(/{/g) || []).length;
    const closeBraces = (trimmedExpr.match(/}/g) || []).length;
    if (openBraces !== closeBraces) {
      return { isValid: false, error: 'Unbalanced braces in formula' };
    }

    // Check for balanced parentheses
    const openParens = (trimmedExpr.match(/\(/g) || []).length;
    const closeParens = (trimmedExpr.match(/\)/g) || []).length;
    if (openParens !== closeParens) {
      return { isValid: false, error: 'Unbalanced parentheses in formula' };
    }

    // Check for valid attribute references (must be in {category.attribute} format)
    const attributeRefs = trimmedExpr.match(/{[^}]+}/g) || [];
    for (const ref of attributeRefs) {
      const attrName = ref.slice(1, -1); // Remove braces
      if (!attrName.includes('.')) {
        return { isValid: false, error: `Invalid attribute reference: ${ref}. Must be in format {category.attribute}` };
      }
      
      // Check if attribute exists
      const attrExists = attributes.some(a => a.full_name === attrName);
      if (!attrExists) {
        return { isValid: false, error: `Attribute not found: ${ref}` };
      }
    }

    // Check for valid operators and numbers
    // Remove attribute references and check remaining content
    let formulaWithoutAttrs = trimmedExpr;
    attributeRefs.forEach(ref => {
      formulaWithoutAttrs = formulaWithoutAttrs.replace(ref, 'X');
    });

    // Remove spaces for easier validation
    const compactFormula = formulaWithoutAttrs.replace(/\s/g, '');

    // Check for invalid characters (only allow numbers, operators, spaces, and X placeholder)
    const validPattern = /^[X0-9+\-*/%().\s]+$/;
    if (!validPattern.test(formulaWithoutAttrs)) {
      return { isValid: false, error: 'Formula contains invalid characters. Only numbers and operators (+, -, *, /, %, parentheses) are allowed' };
    }

    // Check if formula is just an operator
    if (/^[+\-*/%]+$/.test(compactFormula)) {
      return { isValid: false, error: 'Formula cannot be just an operator. Add numbers or attributes.' };
    }

    // Check for operators at the start (except minus for negative numbers)
    if (/^[+*/%]/.test(compactFormula)) {
      return { isValid: false, error: 'Formula cannot start with an operator (except minus for negative numbers)' };
    }

    // Check for operators at the end
    if (/[+\-*/%]$/.test(compactFormula)) {
      return { isValid: false, error: 'Formula cannot end with an operator' };
    }

    // Check for consecutive operators (except for negative numbers like X+-5)
    const consecutiveOps = /[+*/%]{2,}|--|\+\+|\*\*|\/\/|%%/g;
    if (consecutiveOps.test(compactFormula)) {
      return { isValid: false, error: 'Formula contains consecutive operators' };
    }

    // Check for operators next to parentheses in invalid ways
    if (/[+\-*/%]\)/.test(compactFormula) && !/[X0-9][+\-*/%]\)/.test(compactFormula)) {
      return { isValid: false, error: 'Invalid operator before closing parenthesis' };
    }

    // Check that formula has at least one operand (number or attribute)
    if (!compactFormula.match(/[X0-9]/)) {
      return { isValid: false, error: 'Formula must contain at least one number or attribute' };
    }

    // Check for empty parentheses
    if (/\(\s*\)/.test(formulaWithoutAttrs)) {
      return { isValid: false, error: 'Empty parentheses are not allowed' };
    }

    return { isValid: true };
  };

  const handleSave = async () => {
    // Clear previous validation errors
    setValidationErrors({});
    
    // Validation
    if (outputSets.length === 0) {
      alert('Please configure at least one execution path by clicking "Configure Output" on a path above');
      return;
    }

    const newValidationErrors: { [setId: string]: { [outputIndex: number]: string } } = {};

    for (const set of outputSets) {
      if (!set.name.trim()) {
        alert('Please provide names for all output sets');
        return;
      }

      const hasOutputs = (set.static_outputs?.length || 0) + (set.dynamic_outputs?.length || 0) > 0;
      if (!hasOutputs) {
        alert(`Output Set "${set.name}": Please add at least one output field (static or dynamic)`);
        return;
      }

      // Check for duplicate field names within the same output set
      const selectedFields = getSelectedFieldsInSet(set.id);
      const duplicates = selectedFields.filter((field, index) => selectedFields.indexOf(field) !== index);
      if (duplicates.length > 0) {
        alert(`Output Set "${set.name}": Duplicate field detected: ${duplicates[0]}. Each field can only be used once per output set.`);
        return;
      }

      // Check for empty field names
      const emptyStaticFields = (set.static_outputs || []).some(o => !o.field_name);
      const emptyDynamicFields = (set.dynamic_outputs || []).some(o => !o.field_name);
      if (emptyStaticFields || emptyDynamicFields) {
        alert(`Output Set "${set.name}": All output fields must have a field name selected`);
        return;
      }

      // Check for empty static values
      const emptyStaticValues = (set.static_outputs || []).some(o => !o.value || !o.value.trim());
      if (emptyStaticValues) {
        alert(`Output Set "${set.name}": All static output fields must have a value`);
        return;
      }

      // Validate dynamic formulas
      (set.dynamic_outputs || []).forEach((output, idx) => {
        const validation = validateFormula(output.expression);
        if (!validation.isValid) {
          if (!newValidationErrors[set.id]) {
            newValidationErrors[set.id] = {};
          }
          newValidationErrors[set.id][idx] = validation.error || 'Invalid formula';
        }
      });
    }

    // If there are validation errors, show them and stop
    if (Object.keys(newValidationErrors).length > 0) {
      setValidationErrors(newValidationErrors);
      alert('Please fix the formula validation errors before saving');
      return;
    }

    setIsSaving(true);
    try {
      // Auto-calculate priority based on order
      const outputsWithPriority = outputSets.map((set, index) => ({
        ...set,
        priority: index + 1,
      }));

      // Convert to n8n webhook format
      const outputs = outputsWithPriority.map(set => ({
        output_name: set.name,
        output_type: 'multiple',
        output_value: JSON.stringify({
          static: set.static_outputs || [],
          dynamic: set.dynamic_outputs || [],
        }),
        priority: set.priority,
        execution_path: set.execution_path || {},
        description: set.description || '',
      }));

      // Send to n8n webhook
      const payload = {
        action: 'save_end_node_outputs',
        policyId,
        nodeId,
        nodeName,
        outputs,
        timestamp: new Date().toISOString()
      };

      console.log('Sending to n8n webhook:', payload);

      const response = await fetch('http://localhost:5678/webhook/c67de354-c9b8-482f-9cd7-b1c6489ab7b0', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      console.log('n8n webhook response:', result);

      alert('Output configuration saved successfully!');
      onClose();
    } catch (error) {
      console.error('Error saving output configurations:', error);
      alert('Failed to save output configurations: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-2xl">
            <Sparkles className="h-6 w-6 text-purple-500" />
            Output Configuration
          </DialogTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Configure outputs for: <span className="font-semibold text-foreground">{nodeName}</span>
          </p>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-muted-foreground">Loading...</div>
          </div>
        ) : (
          <ScrollArea className="max-h-[calc(90vh-200px)] pr-4">
            <div className="space-y-4">
              {/* End Node Info Section */}
              <div className="border rounded-lg overflow-hidden bg-gradient-to-br from-blue-50 to-indigo-50">
                <button
                  onClick={() => toggleSection('endNode')}
                  className="w-full flex items-center justify-between p-4 hover:bg-white/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-500 rounded-lg">
                      <Info className="h-4 w-4 text-white" />
                    </div>
                    <div className="text-left">
                      <h3 className="font-semibold text-gray-900">End Node Details</h3>
                      <p className="text-xs text-gray-600">Node name, type, and status</p>
                    </div>
                  </div>
                  {expandedSections.endNode ? (
                    <ChevronUp className="h-5 w-5 text-gray-500" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-gray-500" />
                  )}
                </button>
                {expandedSections.endNode && (
                  <div className="p-4 border-t bg-white/70 space-y-3">
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-xs font-medium text-gray-500 mb-1">Name</p>
                        <p className="text-sm font-semibold text-gray-900">{nodeName}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-gray-500 mb-1">Type</p>
                        <p className="text-sm font-semibold text-gray-900">End Node</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-gray-500 mb-1">Status</p>
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                          <p className="text-sm font-semibold text-green-700">Active</p>
                        </div>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-gray-500 mb-1">Description</p>
                      <p className="text-sm text-gray-700">
                        This end node represents a terminal state in your policy flow. Configure outputs to define what happens when execution reaches this node.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Detected Valid Paths Section */}
              <div className="border rounded-lg overflow-hidden bg-gradient-to-br from-green-50 to-emerald-50">
                <button
                  onClick={() => toggleSection('paths')}
                  className="w-full flex items-center justify-between p-4 hover:bg-white/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-500 rounded-lg">
                      <GitBranch className="h-4 w-4 text-white" />
                    </div>
                    <div className="text-left">
                      <h3 className="font-semibold text-gray-900">
                        Detected Valid Paths ({actualPaths.length})
                      </h3>
                      <p className="text-xs text-gray-600">All possible execution paths to this node</p>
                    </div>
                  </div>
                  {expandedSections.paths ? (
                    <ChevronUp className="h-5 w-5 text-gray-500" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-gray-500" />
                  )}
                </button>
                {expandedSections.paths && (
                  <div className="p-4 border-t bg-white/70">
                    {actualPaths.length === 0 ? (
                      <p className="text-sm text-gray-500">No valid paths detected</p>
                    ) : (
                      <div className="space-y-2">
                        {actualPaths.map((path, idx) => {
                          // Check if this path is already configured
                          const isConfigured = outputSets.some(set =>
                            JSON.stringify(set.execution_path) === JSON.stringify(path)
                          );

                          return (
                            <div key={idx} className="bg-white border rounded-lg p-3 shadow-sm hover:shadow-md transition-shadow">
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                  <div className="px-2 py-0.5 bg-green-100 text-green-700 text-xs font-semibold rounded">
                                    Path {idx + 1}
                                  </div>
                                  {isConfigured && (
                                    <div className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-semibold rounded flex items-center gap-1">
                                      <Sparkles className="h-3 w-3" />
                                      Configured
                                    </div>
                                  )}
                                </div>
                                <Button
                                  size="sm"
                                  onClick={() => addOutputSetFromPath(path, idx + 1)}
                                  disabled={isConfigured}
                                  className="h-8 gap-2"
                                  variant={isConfigured ? "outline" : "default"}
                                >
                                  <Plus className="h-4 w-4" />
                                  {isConfigured ? 'Configured' : 'Configure Output'}
                                </Button>
                              </div>
                              {Object.entries(path).length === 0 ? (
                                <p className="text-xs text-gray-500 font-mono">Direct path (no rules)</p>
                              ) : (
                                <div className="flex flex-wrap gap-2">
                                  {Object.entries(path).map(([ruleId, result]) => {
                                    const rule = ruleNodes.find(r => r.node_id === ruleId);
                                    return (
                                      <div key={ruleId} className="flex items-center gap-1 text-xs">
                                        <span className="font-medium text-gray-700">{rule?.name || ruleId}</span>
                                        <span className="text-gray-400">→</span>
                                        <span className={`px-2 py-0.5 rounded font-semibold ${result === 'pass' ? 'bg-green-100 text-green-700' :
                                          result === 'fail' ? 'bg-red-100 text-red-700' :
                                            'bg-blue-100 text-blue-700'
                                          }`}>
                                          {result}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Output Configuration Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">Output Configuration</h3>
                  <p className="text-sm text-muted-foreground">Configure outputs for each path above</p>
                </div>

                {outputSets.map((set) => (
                  <div key={set.id} id={`output-set-${set.id}`} className="border rounded-lg overflow-hidden shadow-sm bg-white">
                    {/* Output Set Header */}
                    <div className="bg-gradient-to-r from-purple-50 to-pink-50 border-b">
                      <button
                        onClick={() => toggleOutputSet(set.id)}
                        className="w-full flex items-center justify-between p-4 hover:bg-white/50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-purple-500 rounded-lg">
                            <Zap className="h-4 w-4 text-white" />
                          </div>
                          <div className="text-left">
                            <Input
                              value={set.name}
                              onChange={(e) => {
                                e.stopPropagation();
                                updateOutputSet(set.id, { name: e.target.value });
                              }}
                              onClick={(e) => e.stopPropagation()}
                              className="font-semibold text-gray-900 border-0 bg-transparent p-0 h-auto focus-visible:ring-0"
                              placeholder="Output Set Name"
                            />
                            <p className="text-xs text-gray-600 mt-0.5">
                              {set.type === 'execution_path' ? 'Execution Path' : 'Output Configuration'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {outputSets.length > 1 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeOutputSet(set.id);
                              }}
                              className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                          {expandedOutputSets[set.id] ? (
                            <ChevronUp className="h-5 w-5 text-gray-500" />
                          ) : (
                            <ChevronDown className="h-5 w-5 text-gray-500" />
                          )}
                        </div>
                      </button>
                    </div>

                    {/* Output Set Content */}
                    {expandedOutputSets[set.id] && (
                      <div className="p-4 space-y-4">
                        {/* Selected Path Display (Read-Only) */}
                        <div className="space-y-2">
                          <Label className="flex items-center gap-2">
                            <GitBranch className="h-4 w-4 text-green-500" />
                            Selected Execution Path
                          </Label>
                          <div className="border rounded-lg p-3 bg-gradient-to-br from-green-50 to-emerald-50">
                            {Object.entries(set.execution_path || {}).length === 0 ? (
                              <p className="text-xs text-gray-500 font-mono">Direct path (no rules)</p>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                {Object.entries(set.execution_path || {}).map(([ruleId, result]) => {
                                  const rule = ruleNodes.find(r => r.node_id === ruleId);
                                  return (
                                    <div key={ruleId} className="flex items-center gap-1 text-xs bg-white px-2 py-1 rounded border shadow-sm">
                                      <span className="font-medium text-gray-700">{rule?.name || ruleId}</span>
                                      <span className="text-gray-400">→</span>
                                      <span className={`px-2 py-0.5 rounded font-semibold ${result === 'pass' ? 'bg-green-100 text-green-700' :
                                        result === 'fail' ? 'bg-red-100 text-red-700' :
                                          'bg-blue-100 text-blue-700'
                                        }`}>
                                        {result}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Output Configuration */}
                        {/* Static Outputs */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="flex items-center gap-2">
                              <Hash className="h-4 w-4 text-blue-500" />
                              Static Outputs
                            </Label>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => addStaticOutput(set.id)}
                            >
                              <Plus className="h-3 w-3 mr-1" />
                              Add
                            </Button>
                          </div>
                          <div className="space-y-2">
                            {(set.static_outputs || []).map((output, idx) => (
                              <div key={idx} className="flex items-center gap-2 bg-blue-50 p-3 rounded-lg border border-blue-200">
                                <Select
                                  value={output.field_name}
                                  onValueChange={(value) => updateStaticOutput(set.id, idx, 'field_name', value)}
                                >
                                  <SelectTrigger className="flex-1 bg-white">
                                    <SelectValue placeholder="Select field..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {outputParameters
                                      .filter(param => {
                                        const fieldName = param.parameter_name || param.name;
                                        const selectedFields = getSelectedFieldsInSet(set.id);
                                        // Show if not selected, or if it's the current field
                                        return !selectedFields.includes(fieldName) || output.field_name === fieldName;
                                      })
                                      .map(param => (
                                        <SelectItem key={param.id} value={param.parameter_name || param.name}>
                                          {param.parameter_name || param.name} ({param.data_type})
                                        </SelectItem>
                                      ))}
                                  </SelectContent>
                                </Select>
                                <span className="text-gray-400">=</span>
                                <Input
                                  value={output.value}
                                  onChange={(e) => updateStaticOutput(set.id, idx, 'value', e.target.value)}
                                  placeholder="Value"
                                  className="flex-1 bg-white"
                                />
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => removeStaticOutput(set.id, idx)}
                                  className="h-8 w-8 p-0 text-red-500 hover:text-red-700"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            ))}
                            {(set.static_outputs?.length || 0) === 0 && (
                              <p className="text-xs text-muted-foreground text-center py-2">
                                No static outputs defined
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Dynamic Outputs */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="flex items-center gap-2">
                              <Code2 className="h-4 w-4 text-purple-500" />
                              Dynamic Outputs
                            </Label>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => addDynamicOutput(set.id)}
                            >
                              <Plus className="h-3 w-3 mr-1" />
                              Add
                            </Button>
                          </div>
                          <div className="space-y-3">
                            {(set.dynamic_outputs || []).map((output, idx) => (
                              <div key={idx} className="bg-purple-50 p-4 rounded-lg border border-purple-200 space-y-3">
                                {/* Field Selection */}
                                <div className="flex items-center gap-2">
                                  <Label className="text-xs text-gray-600 min-w-[80px]">Field Name:</Label>
                                  <Select
                                    value={output.field_name}
                                    onValueChange={(value) => updateDynamicOutput(set.id, idx, 'field_name', value)}
                                  >
                                    <SelectTrigger className="flex-1 bg-white">
                                      <SelectValue placeholder="Select field..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {outputParameters
                                        .filter(param => {
                                          const fieldName = param.parameter_name || param.name;
                                          const selectedFields = getSelectedFieldsInSet(set.id);
                                          // Show if not selected, or if it's the current field
                                          return !selectedFields.includes(fieldName) || output.field_name === fieldName;
                                        })
                                        .map(param => (
                                          <SelectItem key={param.id} value={param.parameter_name || param.name}>
                                            {param.parameter_name || param.name} ({param.data_type})
                                          </SelectItem>
                                        ))}
                                    </SelectContent>
                                  </Select>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => removeDynamicOutput(set.id, idx)}
                                    className="h-8 w-8 p-0 text-red-500 hover:text-red-700"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>

                                {/* Formula Builder - Compact Single Line */}
                                <div className="space-y-2">
                                  <Label className="text-xs text-gray-600">Build Formula:</Label>

                                  {/* All controls in one line */}
                                  <div className="flex items-center gap-2">
                                    {/* Attribute Selector */}
                                    <Select
                                      value=""
                                      onValueChange={(value) => {
                                        const attr = attributes.find(a => a.id === parseInt(value));
                                        if (attr) {
                                          const newExpr = output.expression + (output.expression && !output.expression.endsWith(' ') ? ' ' : '') + `{${attr.full_name}}`;
                                          updateDynamicOutput(set.id, idx, 'expression', newExpr);
                                        }
                                      }}
                                    >
                                      <SelectTrigger className="w-[300px] bg-white text-sm h-9">
                                        <SelectValue placeholder="Add attribute..." />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {attributes.map(attr => (
                                          <SelectItem key={attr.id} value={attr.id.toString()}>
                                            {attr.full_name} ({attr.data_type})
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>

                                    {/* Operator Dropdown */}
                                    <Select
                                      value=""
                                      onValueChange={(op) => {
                                        const newExpr = output.expression + (output.expression && !output.expression.endsWith(' ') ? ' ' : '') + op;
                                        updateDynamicOutput(set.id, idx, 'expression', newExpr);
                                      }}
                                    >
                                      <SelectTrigger className="w-[200px] bg-white text-sm h-9">
                                        <SelectValue placeholder="Operator" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="+">+ (Add)</SelectItem>
                                        <SelectItem value="-">- (Subtract)</SelectItem>
                                        <SelectItem value="*">* (Multiply)</SelectItem>
                                        <SelectItem value="/">/ (Divide)</SelectItem>
                                        <SelectItem value="%">% (Modulo)</SelectItem>
                                        <SelectItem value="(">(</SelectItem>
                                        <SelectItem value=")">)</SelectItem>
                                      </SelectContent>
                                    </Select>

                                    {/* Number Input */}
                                    <Input
                                      type="text"
                                      placeholder="Number..."
                                      className="w-[260px] bg-white text-sm h-9"
                                      onKeyPress={(e) => {
                                        if (e.key === 'Enter') {
                                          const input = e.currentTarget;
                                          if (input.value.trim()) {
                                            const newExpr = output.expression + (output.expression && !output.expression.endsWith(' ') ? ' ' : '') + input.value.trim();
                                            updateDynamicOutput(set.id, idx, 'expression', newExpr);
                                            input.value = '';
                                          }
                                        }
                                      }}
                                    />

                                    {/* Add Button */}
                                    <Button
                                      type="button"
                                      size="sm"
                                      className="h-9"
                                      onClick={(e) => {
                                        const container = e.currentTarget.parentElement;
                                        const input = container?.querySelector('input[type="text"]') as HTMLInputElement;
                                        if (input && input.value.trim()) {
                                          const newExpr = output.expression + (output.expression && !output.expression.endsWith(' ') ? ' ' : '') + input.value.trim();
                                          updateDynamicOutput(set.id, idx, 'expression', newExpr);
                                          input.value = '';
                                        }
                                      }}
                                    >
                                      Add
                                    </Button>

                                    {/* Clear Button */}
                                    <button
                                      type="button"
                                      onClick={() => updateDynamicOutput(set.id, idx, 'expression', '')}
                                      className="text-xs text-red-600 hover:text-red-700 flex items-center gap-1 px-2 h-9"
                                      title="Clear formula"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      Clear
                                    </button>
                                  </div>

                                  {/* Formula Display - Single Line Below */}
                                  <div className={`p-2 bg-white border rounded-md text-sm font-mono break-all min-h-[40px] flex items-center ${
                                    validationErrors[set.id]?.[idx] ? 'border-red-500' : 'border-gray-300'
                                  }`}>
                                    {output.expression || <span className="text-gray-400">Formula will appear here...</span>}
                                  </div>

                                  {/* Validation Error Display */}
                                  {validationErrors[set.id]?.[idx] && (
                                    <div className="flex items-start gap-2 p-2 bg-red-50 border border-red-200 rounded-md">
                                      <svg className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                      </svg>
                                      <span className="text-xs text-red-700">{validationErrors[set.id][idx]}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                            {(set.dynamic_outputs?.length || 0) === 0 && (
                              <p className="text-xs text-muted-foreground text-center py-2">
                                No dynamic outputs defined
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {outputSets.length === 0 && (
                  <div className="text-center py-12 border-2 border-dashed rounded-lg bg-gradient-to-br from-purple-50 to-pink-50">
                    <GitBranch className="h-12 w-12 text-purple-300 mx-auto mb-3" />
                    <p className="text-gray-700 font-medium mb-2">No output sets configured yet</p>
                    <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
                      Click the <span className="font-semibold text-purple-600">"Configure Output"</span> button on any detected path above to get started
                    </p>
                    <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                      <span>Select a path from the "Detected Valid Paths" section</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </ScrollArea>
        )}

        {/* Footer */}
        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isLoading || isSaving || outputSets.length === 0}>
            {isSaving ? 'Saving...' : 'Save Configuration'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
