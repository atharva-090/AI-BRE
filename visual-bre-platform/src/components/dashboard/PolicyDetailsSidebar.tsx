import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { X, Edit, Play, Trash2, Clock, User, Calendar } from 'lucide-react';
import type { Policy } from '@/types';

interface PolicyDetailsSidebarProps {
  policy: Policy;
  onClose: () => void;
  onEdit: (policyId: number) => void;
  onTest: (policyId: number) => void;
  onDelete: (policyId: number) => void;
}

const getStatusColor = (status: string) => {
  switch (status.toLowerCase()) {
    case 'active':
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
    case 'draft':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
    case 'archived':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
  }
};

export const PolicyDetailsSidebar: React.FC<PolicyDetailsSidebarProps> = ({
  policy,
  onClose,
  onEdit,
  onTest,
  onDelete,
}) => {
  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Policy Details</h2>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        
        <div className="space-y-3">
          <div>
            <h3 className="font-medium text-lg">{policy.name}</h3>
            <Badge className={getStatusColor(policy.status)}>
              {policy.status}
            </Badge>
          </div>
          
          {policy.description && (
            <p className="text-sm text-muted-foreground">
              {policy.description}
            </p>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 p-6 space-y-6">
        {/* Metadata */}
        <div className="space-y-4">
          <h4 className="font-medium">Metadata</h4>
          
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Created:</span>
              <span>{new Date(policy.created_at || policy.last_modified).toLocaleDateString()}</span>
            </div>
            
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Last Modified:</span>
              <span>{new Date(policy.last_modified).toLocaleDateString()}</span>
            </div>
            
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Version:</span>
              <span>1.0</span>
            </div>
          </div>
        </div>

        {/* Version History */}
        <div className="space-y-4">
          <h4 className="font-medium">Recent Activity</h4>
          
          <div className="space-y-2 text-sm">
            <div className="p-3 bg-muted/50 rounded-lg">
              <div className="font-medium">Policy Updated</div>
              <div className="text-muted-foreground">
                {new Date(policy.last_modified).toLocaleDateString()} - Modified policy rules
              </div>
            </div>
            
            <div className="p-3 bg-muted/50 rounded-lg">
              <div className="font-medium">Policy Created</div>
              <div className="text-muted-foreground">
                {new Date(policy.created_at || policy.last_modified).toLocaleDateString()} - Initial policy creation
              </div>
            </div>
          </div>
        </div>

        {/* Test Results */}
        <div className="space-y-4">
          <h4 className="font-medium">Recent Test Runs</h4>
          
          <div className="text-sm text-muted-foreground">
            No recent test runs available
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="p-6 border-t border-border">
        <div className="space-y-2">
          <Button 
            className="w-full justify-start" 
            onClick={() => onEdit(policy.id)}
          >
            <Edit className="h-4 w-4 mr-2" />
            Edit Policy
          </Button>
          
          <Button 
            variant="outline" 
            className="w-full justify-start"
            onClick={() => onTest(policy.id)}
          >
            <Play className="h-4 w-4 mr-2" />
            Test Policy
          </Button>
          
          <Button 
            variant="destructive" 
            className="w-full justify-start"
            onClick={() => onDelete(policy.id)}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete Policy
          </Button>
        </div>
      </div>
    </div>
  );
};