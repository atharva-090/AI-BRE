import React from 'react';

export const Categories: React.FC = () => {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Categories & Attributes</h1>
        <p className="text-muted-foreground">
          Manage data categories and their attributes
        </p>
      </div>
      
      <div className="bg-card p-6 rounded-lg border">
        <p className="text-muted-foreground text-center py-8">
          Categories and attributes management will be implemented in future tasks
        </p>
      </div>
    </div>
  );
};