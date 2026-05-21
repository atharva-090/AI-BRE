import React from 'react';
import { Button } from '@/components/ui/button';
import { FileText, Plus, Search } from 'lucide-react';

interface PolicyTableEmptyStateProps {
  isFiltered: boolean;
  onCreatePolicy?: () => void;
  onClearFilters?: () => void;
}

export const PolicyTableEmptyState: React.FC<PolicyTableEmptyStateProps> = ({
  isFiltered,
  onCreatePolicy,
  onClearFilters,
}) => {
  if (isFiltered) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4">
        <div className="rounded-full bg-muted p-4 mb-4">
          <Search className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold mb-2">No policies match your search</h3>
        <p className="text-muted-foreground text-center mb-4 max-w-md">
          Try adjusting your search terms or filters to find what you're looking for.
        </p>
        {onClearFilters && (
          <Button variant="outline" onClick={onClearFilters}>
            Clear Filters
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      <div className="rounded-full bg-muted p-4 mb-4">
        <FileText className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold mb-2">No policies yet</h3>
      <p className="text-muted-foreground text-center mb-4 max-w-md">
        Get started by creating your first business rule policy. You can define rules, 
        set conditions, and manage your business logic all in one place.
      </p>
      {onCreatePolicy && (
        <Button onClick={onCreatePolicy}>
          <Plus className="h-4 w-4 mr-2" />
          Create Policy
        </Button>
      )}
    </div>
  );
};