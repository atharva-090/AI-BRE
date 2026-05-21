import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface CanvasErrorStateProps {
  errors: string[];
  onRetry?: () => void;
  onReset?: () => void;
}

/**
 * Error state component for canvas reconstruction failures
 * Requirements: 8.5 - Error handling for canvas data
 */
export const CanvasErrorState: React.FC<CanvasErrorStateProps> = ({
  errors,
  onRetry,
  onReset
}) => {
  return (
    <div className="h-full w-full flex items-center justify-center bg-muted/20">
      <div className="text-center space-y-4 max-w-md p-6">
        <AlertTriangle className="h-12 w-12 text-destructive mx-auto" />
        
        <div>
          <h2 className="text-lg font-semibold mb-2">Canvas Data Error</h2>
          <p className="text-muted-foreground mb-4">
            There was a problem loading the canvas data for this policy.
          </p>
        </div>

        {errors.length > 0 && (
          <div className="text-left bg-destructive/10 border border-destructive/20 rounded-lg p-3">
            <h3 className="text-sm font-medium text-destructive mb-2">Error Details:</h3>
            <ul className="text-xs text-destructive/80 space-y-1">
              {errors.map((error, index) => (
                <li key={index}>• {error}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex gap-2 justify-center">
          {onRetry && (
            <Button variant="outline" onClick={onRetry}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Retry
            </Button>
          )}
          {onReset && (
            <Button onClick={onReset}>
              Start Fresh
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};