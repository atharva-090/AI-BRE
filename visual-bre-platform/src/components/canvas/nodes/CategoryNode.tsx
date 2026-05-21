import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { Database, Home } from 'lucide-react';

interface CategoryNodeData {
  label?: string;
  categoryId?: number;
  categoryName?: string;
  required?: boolean;
  icon?: string;
}

interface CategoryNodeProps {
  data: CategoryNodeData;
  selected?: boolean;
}

export const CategoryNode: React.FC<CategoryNodeProps> = ({ data, selected }) => {
  const getIcon = () => {
    switch (data.icon) {
      case 'home':
        return Home;
      case 'database':
        return Database;
      default:
        return Database;
    }
  };

  const IconComponent = getIcon();

  return (
    <div className={`
      relative bg-gradient-to-br from-purple-500 to-purple-600 
      text-white rounded-lg shadow-lg border-2 transition-all duration-200
      ${selected ? 'border-purple-300 shadow-xl scale-105' : 'border-purple-400'}
      hover:shadow-xl hover:scale-105 min-w-[160px] p-3
    `}>
      <div className="flex items-center gap-2 mb-1">
        <div className="p-1 bg-white/20 rounded-full">
          <IconComponent className="h-4 w-4" />
        </div>
        <span className="font-medium text-sm">
          {data.categoryName || data.label || 'Category'}
        </span>
      </div>
      
      {data.required && (
        <div className="inline-block text-xs bg-yellow-500 text-yellow-900 px-2 py-0.5 rounded-full font-medium">
          Required
        </div>
      )}
      
      {/* Animated border glow */}
      <div className="absolute inset-0 rounded-lg bg-purple-400/20 animate-pulse" />
      
      <Handle
        type="target"
        position={Position.Left}
        className="!bg-purple-300 !border-purple-500 !w-3 !h-3"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!bg-purple-300 !border-purple-500 !w-3 !h-3"
      />
    </div>
  );
};