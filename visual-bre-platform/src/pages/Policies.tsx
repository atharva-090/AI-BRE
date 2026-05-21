import React from 'react';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';

export const Policies: React.FC = () => {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Policies</h1>
          <p className="text-muted-foreground">
            Create and manage your business rule policies
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          New Policy
        </Button>
      </div>

      <div className="bg-card p-6 rounded-lg border">
        <p className="text-muted-foreground text-center py-8">
          Policy management interface will be implemented in future tasks
        </p>
      </div>
    </div>
  );
};