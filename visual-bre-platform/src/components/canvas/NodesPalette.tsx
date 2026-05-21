import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Play, 
  Square, 
  GitBranch, 
  GripVertical
} from 'lucide-react';
import type { Rule } from '@/types';

interface NodesPaletteProps {
  onNodeDrag: (nodeType: string, ruleData?: Rule) => void;
  hasStartNode?: boolean;
}

interface DraggableNodeProps {
  nodeType: 'startNode' | 'endNode' | 'ruleNode';
  icon: React.ReactNode;
  title: string;
  description: string;
  color: string;
  ruleData?: Rule;
  onDragStart: (nodeType: string, ruleData?: Rule) => void;
  disabled?: boolean;
}

const DraggableNode: React.FC<DraggableNodeProps> = ({
  nodeType,
  icon,
  title,
  description,
  color,
  ruleData,
  onDragStart,
  disabled = false,
}) => {
  const handleDragStart = (event: React.DragEvent) => {
    if (disabled) {
      event.preventDefault();
      return;
    }
    
    // Set drag data for React Flow
    event.dataTransfer.setData('application/reactflow', nodeType);
    event.dataTransfer.setData('application/json', JSON.stringify({
      nodeType,
      ruleData
    }));
    event.dataTransfer.effectAllowed = 'move';
    
    // Call the callback
    onDragStart(nodeType, ruleData);
  };

  const getColorClasses = (color: string) => {
    switch (color) {
      case 'green':
        return {
          hover: 'hover:border-green-300 hover:bg-green-50/50 dark:hover:bg-green-950/20 dark:hover:border-green-700',
          icon: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
        };
      case 'red':
        return {
          hover: 'hover:border-red-300 hover:bg-red-50/50 dark:hover:bg-red-950/20 dark:hover:border-red-700',
          icon: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
        };
      case 'blue':
        return {
          hover: 'hover:border-blue-300 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 dark:hover:border-blue-700',
          icon: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
        };
      default:
        return {
          hover: 'hover:border-gray-300 hover:bg-gray-50/50 dark:hover:bg-gray-950/20 dark:hover:border-gray-700',
          icon: 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-300'
        };
    }
  };

  const colorClasses = getColorClasses(color);

  return (
    <div
      draggable={!disabled}
      onDragStart={handleDragStart}
      className={`
        group ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-grab active:cursor-grabbing'}
        border-2 border-dashed border-transparent
        ${disabled ? '' : colorClasses.hover}
        rounded-lg p-3 transition-all duration-200
        flex items-start gap-3
      `}
    >
      <div className="flex-shrink-0 mt-0.5">
        <GripVertical className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
      </div>
      
      <div className={`
        flex-shrink-0 p-2 rounded-md
        ${colorClasses.icon}
        group-hover:scale-105 transition-transform
      `}>
        {icon}
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <h4 className="font-medium text-sm truncate">{title}</h4>
        </div>
        <p className="text-xs text-muted-foreground line-clamp-2">
          {description}
        </p>
      </div>
    </div>
  );
};

export const NodesPalette: React.FC<NodesPaletteProps> = ({ onNodeDrag, hasStartNode = false }) => {
  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <GitBranch className="h-4 w-4" />
          Nodes Palette
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Drag nodes onto the canvas to build your policy
        </p>
      </CardHeader>
      
      <CardContent className="flex-1 p-0 overflow-hidden">
        <ScrollArea className="h-full">
          <div className="space-y-3 px-4 pb-4">
            <div>
              <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
                Available Nodes
                <Badge variant="outline" className="text-xs">
                  3
                </Badge>
              </h3>
              
              <div className="space-y-2">
                <DraggableNode
                  nodeType="startNode"
                  icon={<Play className="h-4 w-4" />}
                  title="Start Node"
                  description="Entry point for policy execution. Every policy must have exactly one start node."
                  color="green"
                  onDragStart={onNodeDrag}
                  disabled={hasStartNode}
                />
                
                <DraggableNode
                  nodeType="ruleNode"
                  icon={<GitBranch className="h-4 w-4" />}
                  title="Rule Node"
                  description="Business rule evaluation node with Pass, Fail, and Not Sure outputs. Configure conditions after adding to canvas."
                  color="blue"
                  onDragStart={onNodeDrag}
                />
                
                <DraggableNode
                  nodeType="endNode"
                  icon={<Square className="h-4 w-4" />}
                  title="End Node"
                  description="Terminal node that defines the final outcome of a policy path."
                  color="red"
                  onDragStart={onNodeDrag}
                />
              </div>
            </div>
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};