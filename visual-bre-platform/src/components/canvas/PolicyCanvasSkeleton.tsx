import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading skeleton for PolicyCanvas component
 * Requirements: 8.5 - Proper loading states for policy editor
 */
export const PolicyCanvasSkeleton: React.FC = () => {
  return (
    <div className="h-full w-full bg-muted/20 relative">
      {/* Canvas Header Skeleton */}
      <div className="absolute top-4 left-4 z-10 bg-card border border-border rounded-lg shadow-lg p-3">
        <div className="flex items-center gap-3">
          <Skeleton className="h-4 w-4" />
          <Skeleton className="h-4 w-32" />
          <div className="text-muted-foreground">|</div>
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-20" />
        </div>
      </div>

      {/* Canvas Controls Skeleton */}
      <div className="absolute bottom-4 left-4 z-10 bg-card border border-border rounded-lg shadow-lg p-2">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-8" />
          <Skeleton className="h-8 w-8" />
          <Skeleton className="h-8 w-8" />
          <Skeleton className="h-8 w-8" />
        </div>
      </div>

      {/* Mini Map Skeleton */}
      <div className="absolute bottom-4 right-4 z-10 bg-card border border-border rounded-lg shadow-lg">
        <Skeleton className="h-32 w-48" />
      </div>

      {/* Canvas Content Skeleton */}
      <div className="h-full w-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <div className="text-sm text-muted-foreground">Loading policy canvas...</div>
        </div>
      </div>

      {/* Sample Node Skeletons scattered across canvas */}
      <div className="absolute top-1/4 left-1/4">
        <Skeleton className="h-16 w-32 rounded-lg" />
      </div>
      <div className="absolute top-1/3 right-1/3">
        <Skeleton className="h-20 w-36 rounded-lg" />
      </div>
      <div className="absolute bottom-1/3 left-1/2">
        <Skeleton className="h-16 w-28 rounded-lg" />
      </div>
    </div>
  );
};