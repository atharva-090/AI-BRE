import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '../ui/button';

interface Attribute {
  id: number;
  name: string;
  category_name: string;
  full_name: string;
  data_type: string;
}

interface FormulaBuilderProps {
  attributes: Attribute[];
  value: string;
  onChange: (formula: string) => void;
}

const OPERATORS = [
  { label: '+', value: '+' },
  { label: '-', value: '-' },
  { label: '*', value: '*' },
  { label: '/', value: '/' },
  { label: '%', value: '%' },
  { label: '(', value: '(' },
  { label: ')', value: ')' },
];

export default function FormulaBuilder({ attributes, value, onChange }: FormulaBuilderProps) {
  const [numberInput, setNumberInput] = useState('');

  const addToFormula = (text: string) => {
    const newFormula = value + (value && !value.endsWith(' ') ? ' ' : '') + text;
    onChange(newFormula);
  };

  const addAttribute = (attr: Attribute) => {
    addToFormula(`{${attr.full_name}}`);
  };

  const addOperator = (op: string) => {
    addToFormula(op);
  };

  const addNumber = () => {
    if (numberInput.trim()) {
      addToFormula(numberInput.trim());
      setNumberInput('');
    }
  };

  const clearFormula = () => {
    onChange('');
    setNumberInput('');
  };

  return (
    <div className="space-y-3">
      <div className="text-sm font-medium text-gray-700">Build Formula</div>
      
      {/* Attribute Selector */}
      <div>
        <label className="text-xs text-gray-600 mb-1 block">Add Attribute</label>
        <select
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          onChange={(e) => {
            const attr = attributes.find(a => a.id === parseInt(e.target.value));
            if (attr) {
              addAttribute(attr);
              e.target.value = '';
            }
          }}
          value=""
        >
          <option value="">Select attribute...</option>
          {attributes.map(attr => (
            <option key={attr.id} value={attr.id}>
              {attr.full_name} ({attr.data_type})
            </option>
          ))}
        </select>
      </div>

      {/* Operators */}
      <div>
        <label className="text-xs text-gray-600 mb-1 block">Operators</label>
        <div className="flex gap-1 flex-wrap">
          {OPERATORS.map(op => (
            <button
              key={op.value}
              type="button"
              onClick={() => addOperator(op.value)}
              className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 border border-gray-300 rounded text-sm font-mono transition-colors"
            >
              {op.label}
            </button>
          ))}
        </div>
      </div>

      {/* Number Input */}
      <div>
        <label className="text-xs text-gray-600 mb-1 block">Add Number</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={numberInput}
            onChange={(e) => setNumberInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && addNumber()}
            placeholder="Enter number..."
            className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <Button
            type="button"
            size="sm"
            onClick={addNumber}
            disabled={!numberInput.trim()}
          >
            Add
          </Button>
        </div>
      </div>

      {/* Formula Preview */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-xs text-gray-600">Formula</label>
          <button
            type="button"
            onClick={clearFormula}
            className="text-xs text-red-600 hover:text-red-700 flex items-center gap-1 transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            Clear
          </button>
        </div>
        <div className="min-h-[60px] p-3 bg-gray-50 border border-gray-300 rounded-md text-sm font-mono break-all">
          {value || <span className="text-gray-400">Formula will appear here...</span>}
        </div>
      </div>
    </div>
  );
}
