import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft } from 'lucide-react';
import { PolicyCanvasSkeleton } from './PolicyCanvasSkeleton';

/**
 * Loading skeleton for PolicyEditor page
 * Requirements: 8.5 - Proper loading states for policy editor
 */
export const PolicyEditorSkeleton: React.FC = () => {
  return (
    <div className="h-full flex flex-col">
      {/* Header Skeleton */}
      <div className="border-b border-border p-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ArrowLeft className="h-4 w-4" />
            <span className="text-sm">Back to Policies</span>
          </div>
          <div>
            <Skeleton className="h-6 w-48 mb-1" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-16" />
        </div>
      </div>

      {/* Canvas Area with Sidebar Skeleton */}
      <div className="flex-1 flex bg-muted/20">
        {/* Main Canvas Area */}
        <div className="flex-1">
          <PolicyCanvasSkeleton />
        </div>

        {/* Right Sidebar - Nodes Palette Skeleton */}
        <div className="w-80 border-l border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="h-full p-4">
            <div className="space-y-4">
              {/* Palette Header */}
              <div>
                <Skeleton className="h-5 w-24 mb-2" />
                <Skeleton className="h-4 w-full" />
              </div>

              {/* Node Categories */}
              <div className="space-y-3">
                {/* Start/End Nodes */}
                <div>
                  <Skeleton className="h-4 w-20 mb-2" />
                  <div className="grid grid-cols-2 gap-2">
                    <Skeleton className="h-12 w-full rounded-lg" />
                    <Skeleton className="h-12 w-full rounded-lg" />
                  </div>
                </div>

                {/* Rule Nodes */}
                <div>
                  <Skeleton className="h-4 w-16 mb-2" />
                  <div className="space-y-2">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="border border-border rounded-lg p-3">
                        <Skeleton className="h-4 w-full mb-1" />
                        <Skeleton className="h-3 w-3/4" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};