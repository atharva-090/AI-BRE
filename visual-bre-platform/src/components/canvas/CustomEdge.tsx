import React from 'react';
import {
  getBezierPath,
  EdgeLabelRenderer,
  BaseEdge,
} from '@xyflow/react';
import type { EdgeProps } from '@xyflow/react';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';

export const CustomEdge: React.FC<EdgeProps> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  selected,
}) => {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  // Enhanced styling for selected state
  const edgeStyle = {
    ...style,
    strokeWidth: selected ? (style.strokeWidth as number) + 1 : style.strokeWidth,
    filter: selected ? 'drop-shadow(0 0 6px rgba(59, 130, 246, 0.5))' : 'drop-shadow(0 1px 2px rgba(0,0,0,0.1))',
  };

  return (
    <>
      <BaseEdge
        path={edgePath}
        markerEnd={markerEnd}
        style={edgeStyle}
        className={`transition-all duration-200 ${selected ? 'animate-pulse' : ''}`}
      />
      
      {/* Edge label with delete button when selected */}
      {selected && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              fontSize: 12,
              pointerEvents: 'all',
            }}
            className="nodrag nopan"
          >
            <Button
              size="sm"
              variant="destructive"
              className="h-6 w-6 p-0 rounded-full shadow-lg hover:scale-110 transition-transform"
              onClick={(event) => {
                event.stopPropagation();
                // This will be handled by the parent component
                const deleteEvent = new CustomEvent('deleteEdge', { detail: { edgeId: id } });
                document.dispatchEvent(deleteEvent);
              }}
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
};