import React from 'react';
import { Button } from '@/components/ui/button';
import { 
  Home, 
  ChevronRight, 
  ZoomIn, 
  ZoomOut, 
  Maximize2,
  Grid3X3,
  Info
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useReactFlow } from '@xyflow/react';
import type { Node } from '@xyflow/react';
import type { PolicyDetail } from '@/types';

interface CanvasToolbarProps {
  policyId?: number;
  policy?: PolicyDetail | null;
  selectedNode?: Node | null;
  nodeCount: number;
  edgeCount: number;
}

export const CanvasToolbar: React.FC<CanvasToolbarProps> = ({
  policyId,
  policy,
  selectedNode,
  nodeCount,
  edgeCount,
}) => {
  const { zoomIn, zoomOut, fitView, getZoom } = useReactFlow();
  const currentZoom = Math.round(getZoom() * 100);

  return (
    <div className="glass-panel rounded-2xl shadow-2xl p-4 backdrop-blur-xl">
      <div className="flex items-center gap-6">
        {/* Enhanced Breadcrumb Navigation */}
        <div className="flex items-center gap-2 text-sm">
          <Link 
            to="/dashboard" 
            className="flex items-center gap-2 px-3 py-1.5 text-slate-600 hover:text-slate-800 hover:bg-white/50 rounded-lg transition-all duration-200"
          >
            <Home className="h-4 w-4" />
            <span className="font-medium">Dashboard</span>
          </Link>
          <ChevronRight className="h-4 w-4 text-slate-400" />
          <Link 
            to="/policies" 
            className="flex items-center px-3 py-1.5 text-slate-600 hover:text-slate-800 hover:bg-white/50 rounded-lg transition-all duration-200 font-medium"
          >
            Policies
          </Link>
          <ChevronRight className="h-4 w-4 text-slate-400" />
          <div className="px-3 py-1.5 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/50 rounded-lg">
            <span className="text-slate-800 font-semibold">
              {policy?.name || (policyId ? `Policy ${policyId}` : 'New Policy')}
            </span>
          </div>
        </div>

        {/* Enhanced Divider */}
        <div className="h-6 w-px bg-gradient-to-b from-transparent via-slate-300 to-transparent" />

        {/* Enhanced Canvas Info */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-slate-50 to-gray-50 border border-slate-200/50 rounded-lg">
            <Grid3X3 className="h-4 w-4 text-slate-500" />
            <span className="text-xs font-semibold text-slate-700">{nodeCount} nodes</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-slate-50 to-gray-50 border border-slate-200/50 rounded-lg">
            <span className="text-xs font-semibold text-slate-700">{edgeCount} connections</span>
          </div>
          {selectedNode && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/50 rounded-lg">
              <Info className="h-4 w-4 text-blue-500" />
              <span className="text-xs font-semibold text-blue-700">
                Selected: {String(selectedNode.data?.label || selectedNode.type || 'Unknown')}
              </span>
            </div>
          )}
        </div>

        {/* Enhanced Divider */}
        <div className="h-6 w-px bg-gradient-to-b from-transparent via-slate-300 to-transparent" />

        {/* Enhanced Zoom Controls */}
        <div className="flex items-center gap-2 p-1 bg-gradient-to-r from-white/60 to-slate-50/60 border border-slate-200/50 rounded-xl backdrop-blur-sm">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => zoomOut()}
            className="h-8 w-8 p-0 hover:bg-white/80 hover:scale-110 transition-all duration-200 rounded-lg"
          >
            <ZoomOut className="h-4 w-4 text-slate-600" />
          </Button>
          
          <div className="px-3 py-1.5 text-xs font-bold bg-gradient-to-r from-slate-100 to-gray-100 border border-slate-200/50 rounded-lg min-w-[3.5rem] text-center text-slate-700 shadow-inner">
            {currentZoom}%
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => zoomIn()}
            className="h-8 w-8 p-0 hover:bg-white/80 hover:scale-110 transition-all duration-200 rounded-lg"
          >
            <ZoomIn className="h-4 w-4 text-slate-600" />
          </Button>
          
          <div className="w-px h-4 bg-slate-300" />
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => fitView({ padding: 0.2 })}
            className="h-8 w-8 p-0 hover:bg-white/80 hover:scale-110 transition-all duration-200 rounded-lg"
            title="Fit to view"
          >
            <Maximize2 className="h-4 w-4 text-slate-600" />
          </Button>
        </div>
      </div>
    </div>
  );
};