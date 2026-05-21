import React, { useState } from 'react';
import { Handle, Position } from '@xyflow/react';
import { GitBranch, Code2, Layers, CheckCircle2, XCircle, HelpCircle, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RuleConfigDialog } from '../RuleConfigPanel';

interface RuleNodeData {
  label?: string;
  ruleId?: number;
  expression?: string;
  passExpression?: string;
  failExpression?: string;
  category?: string;
}

interface RuleNodeProps {
  id: string;
  data: RuleNodeData;
  selected?: boolean;
}

export const RuleNode: React.FC<RuleNodeProps> = ({ id, data, selected }) => {
  const [isConfigOpen, setIsConfigOpen] = useState(false);

  const handleSaveRule = async (nodeId: string, ruleData: { name: string; passExpression: string; failExpression: string; description?: string }) => {
    console.log('Rule saved:', { nodeId, ...ruleData });
    
    // Prepare rule data for n8n webhook
    const syncData = {
      node_id: nodeId,
      rule_name: ruleData.name,
      pass_expression: ruleData.passExpression,
      fail_expression: ruleData.failExpression,
      description: ruleData.description || '',
      timestamp: new Date().toISOString(),
    };

    // Send to n8n webhook via db-proxy
    try {
      const response = await fetch('http://localhost:3000/rules/sync-to-n8n', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ruleData: syncData }),
      });

      if (!response.ok) {
        console.error('Failed to sync rule to n8n:', await response.text());
      } else {
        const result = await response.json();
        console.log('✅ Rule synced to n8n:', result);
      }
    } catch (error) {
      console.error('Error syncing rule to n8n:', error);
    }
    
    // TODO: Update node data with new expressions
  };



  return (
    <>
      <RuleConfigDialog
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        nodeId={id}
        ruleId={data.ruleId}
        onSave={handleSaveRule}
      />
    <div className={`
      group relative backdrop-blur-sm bg-gradient-to-br from-white/95 to-slate-50/90
      border border-slate-200/50 rounded-2xl shadow-xl transition-all duration-300
      min-w-[240px] overflow-hidden
      ${selected 
        ? 'shadow-2xl ring-2 ring-blue-400/50 scale-105 bg-gradient-to-br from-white to-blue-50/30' 
        : 'hover:shadow-2xl hover:scale-102 hover:bg-gradient-to-br hover:from-white hover:to-blue-50/20'
      }
    `}>
      {/* Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-indigo-500/5 rounded-2xl" />
      
      {/* Header with Glass Effect */}
      <div className="relative bg-gradient-to-r from-blue-500/10 to-indigo-500/10 backdrop-blur-sm border-b border-blue-200/30 px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="relative p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg">
            <GitBranch className="h-4 w-4 text-white" />
            <div className="absolute inset-0 bg-white/20 rounded-xl" />
          </div>
          <div className="flex-1">
            <span className="font-semibold text-sm text-gray-800 tracking-wide">
              {data.label || 'Rule'}
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              <Code2 className="h-3 w-3 text-blue-500" />
              <span className="text-xs text-blue-600 font-medium">Decision Logic</span>
            </div>
          </div>
          <Button
            onClick={(e) => {
              e.stopPropagation();
              setIsConfigOpen(true);
            }}
            size="sm"
            variant="ghost"
            className="h-8 w-8 p-0 hover:bg-white/20"
          >
            <Settings className="h-4 w-4 text-gray-600" />
          </Button>
        </div>
      </div>
      
      {/* Body with Enhanced Design */}
      <div className="relative px-5 py-4 space-y-3">
        {data.expression && (
          <div className="relative bg-gradient-to-r from-slate-50 to-gray-50 border border-slate-200/50 rounded-xl px-4 py-3 shadow-inner">
            <div className="absolute top-2 right-2">
              <Code2 className="h-3 w-3 text-slate-400" />
            </div>
            <p className="text-xs font-mono text-slate-700 leading-relaxed pr-6">
              {data.expression.length > 35 ? `${data.expression.substring(0, 35)}...` : data.expression}
            </p>
          </div>
        )}
        
        {data.category && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-slate-100/50 to-gray-100/50 rounded-lg border border-slate-200/30">
            <Layers className="h-3 w-3 text-slate-500" />
            <span className="text-xs text-slate-600 font-medium">
              {data.category}
            </span>
          </div>
        )}
        
        {/* Subtle Glow Effect */}
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-blue-300/50 to-transparent" />
      </div>
      
      {/* Connection Handles with Enhanced Design */}
      <Handle
        type="target"
        position={Position.Left}
        className="!bg-gradient-to-br !from-blue-400 !to-indigo-600 !border-2 !border-white !w-4 !h-4 !shadow-lg !transition-all !duration-200 hover:!scale-125 hover:!shadow-xl"
      />
      
      {/* Pass Handle */}
      <Handle
        type="source"
        position={Position.Right}
        id="pass"
        className="!bg-gradient-to-br !from-emerald-400 !to-green-600 !border-2 !border-white !w-4 !h-4 !shadow-lg !transition-all !duration-200 hover:!scale-125 hover:!shadow-xl !top-[25%]"
      />
      
      {/* Fail Handle */}
      <Handle
        type="source"
        position={Position.Right}
        id="fail"
        className="!bg-gradient-to-br !from-red-400 !to-rose-600 !border-2 !border-white !w-4 !h-4 !shadow-lg !transition-all !duration-200 hover:!scale-125 hover:!shadow-xl !top-[50%]"
      />
      
      {/* Not Sure Handle */}
      <Handle
        type="source"
        position={Position.Right}
        id="not-sure"
        className="!bg-gradient-to-br !from-amber-400 !to-orange-600 !border-2 !border-white !w-4 !h-4 !shadow-lg !transition-all !duration-200 hover:!scale-125 hover:!shadow-xl !top-[75%]"
      />
      
      {/* Enhanced Handle Labels */}
      <div className="absolute -right-16 top-[20%] flex items-center gap-1 px-2 py-1 bg-emerald-50 border border-emerald-200 rounded-md shadow-sm">
        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
        <span className="text-xs text-emerald-700 font-semibold">Pass</span>
      </div>
      <div className="absolute -right-16 top-[45%] flex items-center gap-1 px-2 py-1 bg-red-50 border border-red-200 rounded-md shadow-sm">
        <XCircle className="h-3 w-3 text-red-600" />
        <span className="text-xs text-red-700 font-semibold">Fail</span>
      </div>
      <div className="absolute -right-20 top-[70%] flex items-center gap-1 px-2 py-1 bg-amber-50 border border-amber-200 rounded-md shadow-sm">
        <HelpCircle className="h-3 w-3 text-amber-600" />
        <span className="text-xs text-amber-700 font-semibold">Not Sure</span>
      </div>
      
      {/* Floating Particles Effect */}
      <div className="absolute top-2 right-2 w-1 h-1 bg-blue-400/40 rounded-full animate-ping" />
      <div className="absolute top-4 right-6 w-0.5 h-0.5 bg-indigo-300/60 rounded-full animate-pulse" />
    </div>
    </>
  );
};