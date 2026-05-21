import React from 'react';
import type { ConnectionLineComponentProps } from '@xyflow/react';

interface CustomConnectionLineProps extends ConnectionLineComponentProps {
  isValid?: boolean;
}

export const CustomConnectionLine: React.FC<CustomConnectionLineProps> = ({
  fromX,
  fromY,
  toX,
  toY,
  connectionStatus,
}) => {
  // Determine line color based on connection validity
  const getLineColor = () => {
    if (connectionStatus === 'valid') return '#10b981'; // Green
    if (connectionStatus === 'invalid') return '#ef4444'; // Red
    return '#3b82f6'; // Default blue
  };

  const lineColor = getLineColor();
  
  // Calculate control points for smooth curve
  const controlPointX = fromX + (toX - fromX) * 0.5;
  const controlPointY = fromY;
  
  return (
    <g>
      {/* Connection line with smooth curve */}
      <path
        d={`M${fromX},${fromY} Q${controlPointX},${controlPointY} ${toX},${toY}`}
        stroke={lineColor}
        strokeWidth={3}
        fill="none"
        strokeDasharray={connectionStatus === 'invalid' ? '5,5' : 'none'}
        className="transition-all duration-200"
        style={{
          filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))',
        }}
      />
      
      {/* Animated dots for visual feedback */}
      <circle
        cx={fromX + (toX - fromX) * 0.25}
        cy={fromY + (toY - fromY) * 0.25}
        r="3"
        fill={lineColor}
        className="animate-pulse"
      />
      <circle
        cx={fromX + (toX - fromX) * 0.75}
        cy={fromY + (toY - fromY) * 0.75}
        r="2"
        fill={lineColor}
        className="animate-ping"
      />
      
      {/* Arrow head */}
      <defs>
        <marker
          id={`connection-arrow-${connectionStatus || 'default'}`}
          markerWidth="10"
          markerHeight="10"
          refX="8"
          refY="3"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <path
            d="M0,0 L0,6 L9,3 z"
            fill={lineColor}
          />
        </marker>
      </defs>
      
      {/* Apply arrow marker to the line */}
      <path
        d={`M${fromX},${fromY} Q${controlPointX},${controlPointY} ${toX},${toY}`}
        stroke="transparent"
        strokeWidth={3}
        fill="none"
        markerEnd={`url(#connection-arrow-${connectionStatus || 'default'})`}
      />
    </g>
  );
};