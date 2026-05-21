import React, { useState } from 'react';
import { Handle, Position } from '@xyflow/react';
import { CheckCircle, Award, AlertTriangle, Hourglass, Settings2 } from 'lucide-react';
import { OutputConfigPanel } from '../OutputConfigPanel';

interface EndNodeData {
  label?: string;
  result?: 'eligible' | 'not-eligible' | 'pending';
  description?: string;
  policyId?: number;
  nodeId?: string;
}

interface EndNodeProps {
  id: string;
  data: EndNodeData;
  selected?: boolean;
}

export const EndNode: React.FC<EndNodeProps> = ({ id, data, selected }) => {
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  
  // Get policyId from data or from window context (set by PolicyEditor)
  const policyId = data.policyId || (window as any).__policyContext?.policyId;
  
  const getNodeStyle = () => {
    switch (data.result) {
      case 'eligible':
        return {
          gradient: 'from-emerald-500/10 to-green-500/10',
          border: 'border-emerald-200/50',
          iconGradient: 'from-emerald-500 to-green-600',
          textColor: 'text-emerald-800',
          icon: Award,
          statusBg: 'bg-emerald-100',
          statusText: 'text-emerald-800',
          statusLabel: 'Approved',
          ringColor: 'ring-emerald-400/50',
          particles: 'bg-emerald-400/40'
        };
      case 'not-eligible':
        return {
          gradient: 'from-red-500/10 to-rose-500/10',
          border: 'border-red-200/50',
          iconGradient: 'from-red-500 to-rose-600',
          textColor: 'text-red-800',
          icon: AlertTriangle,
          statusBg: 'bg-red-100',
          statusText: 'text-red-800',
          statusLabel: 'Rejected',
          ringColor: 'ring-red-400/50',
          particles: 'bg-red-400/40'
        };
      default:
        return {
          gradient: 'from-amber-500/10 to-orange-500/10',
          border: 'border-amber-200/50',
          iconGradient: 'from-amber-500 to-orange-600',
          textColor: 'text-amber-800',
          icon: Hourglass,
          statusBg: 'bg-amber-100',
          statusText: 'text-amber-800',
          statusLabel: 'Pending Review',
          ringColor: 'ring-amber-400/50',
          particles: 'bg-amber-400/40'
        };
    }
  };

  const style = getNodeStyle();
  const IconComponent = style.icon;

  return (
    <div className={`
      group relative backdrop-blur-sm bg-gradient-to-br from-white/95 to-slate-50/90
      border ${style.border} rounded-2xl shadow-xl transition-all duration-300
      min-w-[200px] overflow-hidden
      ${selected 
        ? `shadow-2xl ring-2 ${style.ringColor} scale-105 bg-gradient-to-br from-white ${style.gradient}` 
        : `hover:shadow-2xl hover:scale-102 hover:bg-gradient-to-br hover:from-white hover:${style.gradient}`
      }
    `}>
      {/* Gradient Overlay */}
      <div className={`absolute inset-0 bg-gradient-to-br ${style.gradient} rounded-2xl`} />
      
      {/* Header with Glass Effect */}
      <div className={`relative bg-gradient-to-r ${style.gradient} backdrop-blur-sm border-b ${style.border} px-5 py-3`}>
        <div className="flex items-center gap-3">
          <div className={`relative p-2 bg-gradient-to-br ${style.iconGradient} rounded-xl shadow-lg`}>
            <IconComponent className="h-4 w-4 text-white" />
            <div className="absolute inset-0 bg-white/20 rounded-xl" />
          </div>
          <div className="flex-1">
            <span className={`font-semibold text-sm ${style.textColor} tracking-wide`}>
              {data.label || 'End'}
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              <CheckCircle className="h-3 w-3 text-current opacity-60" />
              <span className="text-xs font-medium opacity-80">Final Result</span>
            </div>
          </div>
          {/* Configure Output Button - Always show if we have a policyId */}
          {policyId && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsConfigOpen(true);
              }}
              className={`p-1.5 rounded-lg bg-white/80 hover:bg-white border ${style.border} transition-all hover:scale-110 shadow-sm z-10`}
              title="Configure Outputs"
            >
              <Settings2 className={`h-3.5 w-3.5 ${style.textColor}`} />
            </button>
          )}
        </div>
      </div>
      
      {/* Body with Enhanced Design */}
      <div className="relative px-5 py-4 space-y-3">
        {data.description && (
          <div className="relative bg-gradient-to-r from-slate-50/50 to-gray-50/50 border border-slate-200/30 rounded-xl px-4 py-3 shadow-inner">
            <p className="text-xs text-slate-700 leading-relaxed">
              {data.description}
            </p>
          </div>
        )}
        
        {/* Enhanced Status Badge */}
        <div className="flex justify-center">
          <div className={`
            inline-flex items-center gap-2 px-4 py-2 rounded-full shadow-lg
            ${style.statusBg} ${style.statusText} border border-current/20
            backdrop-blur-sm transition-all duration-200 hover:scale-105
          `}>
            <div className={`w-2 h-2 rounded-full bg-current animate-pulse`} />
            <span className="text-xs font-bold tracking-wide">
              {style.statusLabel}
            </span>
          </div>
        </div>
        
        {/* Subtle Glow Effect */}
        <div className={`absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-current/30 to-transparent ${style.textColor}`} />
      </div>
      
      {/* Connection Handle with Enhanced Design */}
      <Handle
        type="target"
        position={Position.Left}
        className={`!bg-gradient-to-br !${style.iconGradient.replace('from-', 'from-').replace('to-', 'to-')} !border-2 !border-white !w-4 !h-4 !shadow-lg !transition-all !duration-200 hover:!scale-125 hover:!shadow-xl`}
      />
      
      {/* Floating Particles Effect */}
      <div className={`absolute top-2 right-2 w-1 h-1 ${style.particles} rounded-full animate-ping`} />
      <div className={`absolute top-4 right-4 w-0.5 h-0.5 ${style.particles} rounded-full animate-pulse`} />
      
      {/* Success/Error specific animations */}
      {data.result === 'eligible' && (
        <div className="absolute top-1 right-1 w-2 h-2 bg-emerald-400/30 rounded-full animate-bounce" />
      )}
      {data.result === 'not-eligible' && (
        <div className="absolute top-1 right-1 w-2 h-2 bg-red-400/30 rounded-full animate-pulse" />
      )}
      
      {/* Output Configuration Dialog */}
      {policyId && (
        <OutputConfigPanel
          isOpen={isConfigOpen}
          onClose={() => setIsConfigOpen(false)}
          policyId={policyId}
          nodeId={data.nodeId || id}
          nodeName={data.label || 'End Node'}
        />
      )}
    </div>
  );
};