import React from 'react';

export const Settings: React.FC = () => {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground">
          Configure application preferences
        </p>
      </div>
      
      <div className="bg-card p-6 rounded-lg border">
        <p className="text-muted-foreground text-center py-8">
          Settings panel will be implemented in future tasks
        </p>
      </div>
    </div>
  );
};