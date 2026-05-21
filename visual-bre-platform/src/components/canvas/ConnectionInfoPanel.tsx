import React from 'react';
import type { Edge, Node } from '@xyflow/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Trash2, ArrowRight, CheckCircle2, XCircle, HelpCircle } from 'lucide-react';

interface ConnectionInfoPanelProps {
  selectedEdge: Edge | null;
  nodes: Node[];
  onDeleteConnection: (edgeId: string) => void;
  onClose: () => void;
}

export const ConnectionInfoPanel: React.FC<ConnectionInfoPanelProps> = ({
  selectedEdge,
  nodes,
  onDeleteConnection,
  onClose,
}) => {
  if (!selectedEdge) return null;

  const sourceNode = nodes.find(node => node.id === selectedEdge.source);
  const targetNode = nodes.find(node => node.id === selectedEdge.target);

  const getHandleInfo = (handleId?: string) => {
    if (!handleId) return { label: 'Default', color: 'bg-blue-500', icon: ArrowRight };
    
    switch (handleId) {
      case 'pass':
        return { label: 'Pass', color: 'bg-green-500', icon: CheckCircle2 };
      case 'fail':
        return { label: 'Fail', color: 'bg-red-500', icon: XCircle };
      case 'not-sure':
        return { label: 'Not Sure', color: 'bg-amber-500', icon: HelpCircle };
      default:
        return { label: 'Default', color: 'bg-blue-500', icon: ArrowRight };
    }
  };

  const handleInfo = getHandleInfo(selectedEdge.sourceHandle || '');
  const HandleIcon = handleInfo.icon;

  return (
    <Card className="w-80 shadow-lg border-l-4 border-l-blue-500">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold">Connection Details</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0"
          >
            ×
          </Button>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Connection Path */}
        <div className="space-y-3">
          <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
            <div className="flex-1">
              <p className="font-medium text-sm text-slate-800">
                {String(sourceNode?.data?.label || 'Unknown Source')}
              </p>
              <p className="text-xs text-slate-500 capitalize">
                {sourceNode?.type?.replace('Node', '') || 'Unknown'} Node
              </p>
            </div>
          </div>
          
          <div className="flex items-center justify-center">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-white border rounded-full shadow-sm">
              <div className={`w-2 h-2 rounded-full ${handleInfo.color}`} />
              <HandleIcon className="h-4 w-4 text-slate-600" />
              <span className="text-sm font-medium text-slate-700">
                {handleInfo.label}
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
            <div className="flex-1">
              <p className="font-medium text-sm text-slate-800">
                {String(targetNode?.data?.label || 'Unknown Target')}
              </p>
              <p className="text-xs text-slate-500 capitalize">
                {targetNode?.type?.replace('Node', '') || 'Unknown'} Node
              </p>
            </div>
          </div>
        </div>

        {/* Connection Properties */}
        <div className="space-y-2">
          <h4 className="font-medium text-sm text-slate-700">Properties</h4>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary" className="text-xs">
              ID: {selectedEdge.id}
            </Badge>
            {selectedEdge.animated && (
              <Badge variant="outline" className="text-xs">
                Animated
              </Badge>
            )}
            {selectedEdge.style?.stroke && (
              <Badge 
                variant="outline" 
                className="text-xs"
                style={{ borderColor: selectedEdge.style.stroke }}
              >
                Styled
              </Badge>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="pt-2 border-t">
          <Button
            variant="destructive"
            size="sm"
            onClick={() => onDeleteConnection(selectedEdge.id)}
            className="w-full flex items-center gap-2"
          >
            <Trash2 className="h-4 w-4" />
            Delete Connection
          </Button>
          <p className="text-xs text-slate-500 mt-2 text-center">
            You can also press Delete key or double-click the connection
          </p>
        </div>
      </CardContent>
    </Card>
  );
};