import React from 'react';
import { AlertTriangle, CheckCircle, Info } from 'lucide-react';

interface ConnectionValidationTooltipProps {
  isVisible: boolean;
  status: 'valid' | 'invalid' | null;
  message?: string;
  position: { x: number; y: number };
}

export const ConnectionValidationTooltip: React.FC<ConnectionValidationTooltipProps> = ({
  isVisible,
  status,
  message,
  position,
}) => {
  if (!isVisible || !status) return null;

  const getStatusConfig = () => {
    switch (status) {
      case 'valid':
        return {
          icon: CheckCircle,
          bgColor: 'bg-green-500',
          textColor: 'text-green-50',
          borderColor: 'border-green-400',
          message: message || 'Valid connection',
        };
      case 'invalid':
        return {
          icon: AlertTriangle,
          bgColor: 'bg-red-500',
          textColor: 'text-red-50',
          borderColor: 'border-red-400',
          message: message || 'Invalid connection',
        };
      default:
        return {
          icon: Info,
          bgColor: 'bg-blue-500',
          textColor: 'text-blue-50',
          borderColor: 'border-blue-400',
          message: message || 'Connection info',
        };
    }
  };

  const config = getStatusConfig();
  const Icon = config.icon;

  return (
    <div
      className={`
        fixed z-50 pointer-events-none
        px-3 py-2 rounded-lg shadow-lg border-2
        ${config.bgColor} ${config.textColor} ${config.borderColor}
        transform -translate-x-1/2 -translate-y-full
        animate-in fade-in-0 zoom-in-95 duration-200
      `}
      style={{
        left: position.x,
        top: position.y - 10,
      }}
    >
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4" />
        <span className="text-sm font-medium whitespace-nowrap">
          {config.message}
        </span>
      </div>
      
      {/* Arrow pointing down */}
      <div
        className={`
          absolute top-full left-1/2 transform -translate-x-1/2
          w-0 h-0 border-l-4 border-r-4 border-t-4
          border-l-transparent border-r-transparent
          ${config.bgColor.replace('bg-', 'border-t-')}
        `}
      />
    </div>
  );
};