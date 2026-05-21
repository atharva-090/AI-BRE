import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { Play, Sparkles } from 'lucide-react';

interface StartNodeData {
  label?: string;
}

interface StartNodeProps {
  data: StartNodeData;
  selected?: boolean;
}

export const StartNode: React.FC<StartNodeProps> = ({ data, selected }) => {
  return (
    <div className={`
      group relative backdrop-blur-sm bg-gradient-to-br from-white/90 to-white/70
      border border-white/20 rounded-2xl shadow-xl transition-all duration-300
      min-w-[180px] overflow-hidden
      ${selected 
        ? 'shadow-2xl ring-2 ring-emerald-400/50 scale-105 bg-gradient-to-br from-white to-emerald-50/30' 
        : 'hover:shadow-2xl hover:scale-102 hover:bg-gradient-to-br hover:from-white hover:to-emerald-50/20'
      }
    `}>
      {/* Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent rounded-2xl" />
      
      {/* Header with Glass Effect */}
      <div className="relative bg-gradient-to-r from-emerald-500/10 to-emerald-600/5 backdrop-blur-sm border-b border-emerald-200/30 px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="relative p-2 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl shadow-lg">
            <Play className="h-4 w-4 text-white" fill="white" />
            <div className="absolute inset-0 bg-white/20 rounded-xl animate-pulse" />
          </div>
          <div>
            <span className="font-semibold text-sm text-gray-800 tracking-wide">
              {data.label || 'Start'}
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              <Sparkles className="h-3 w-3 text-emerald-500" />
              <span className="text-xs text-emerald-600 font-medium">Entry Point</span>
            </div>
          </div>
        </div>
      </div>
      
      {/* Body with Subtle Animation */}
      <div className="relative px-5 py-4">
        <p className="text-xs text-gray-600 leading-relaxed">
          Initiates the policy evaluation workflow
        </p>
        
        {/* Subtle Glow Effect */}
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-emerald-300/50 to-transparent" />
      </div>
      
      {/* Connection Handle with Enhanced Design */}
      <Handle
        type="source"
        position={Position.Right}
        id="default"
        className="!bg-gradient-to-br !from-emerald-400 !to-emerald-600 !border-2 !border-white !w-4 !h-4 !shadow-lg !transition-all !duration-200 hover:!scale-125 hover:!shadow-xl"
      />
      
      {/* Floating Particles Effect */}
      <div className="absolute top-2 right-2 w-1 h-1 bg-emerald-400/40 rounded-full animate-ping" />
      <div className="absolute top-4 right-4 w-0.5 h-0.5 bg-emerald-300/60 rounded-full animate-pulse" />
    </div>
  );
};