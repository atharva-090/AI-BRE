import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

interface DashboardLayoutProps {
  activeTab: 'policies' | 'categories' | 'rules';
  onTabChange: (tab: string) => void;
  children: React.ReactNode;
  rightSidebar?: React.ReactNode;
  showRightSidebar?: boolean;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  activeTab,
  onTabChange,
  children,
  rightSidebar,
  showRightSidebar = false,
}) => {
  return (
    <div className="flex h-full">
      {/* Main Content Area */}
      <div className={cn(
        "flex-1 flex flex-col transition-all duration-300",
        showRightSidebar ? "mr-80" : ""
      )}>
        <div className="border-b border-border">
          <div className="px-6 py-4">
            <h1 className="text-3xl font-bold mb-2">Dashboard</h1>
            <p className="text-muted-foreground">
              Manage your business rules and policies
            </p>
          </div>
          
          <Tabs value={activeTab} onValueChange={onTabChange} className="px-6">
            <TabsList className="grid w-full max-w-2xl grid-cols-3">
              <TabsTrigger value="policies">Policies</TabsTrigger>
              <TabsTrigger value="categories">Categories & Attributes</TabsTrigger>
              <TabsTrigger value="rules">Rules</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        
        <div className="flex-1 overflow-auto">
          <Tabs value={activeTab} className="h-full">
            <TabsContent value="policies" className="h-full m-0 p-6">
              {activeTab === 'policies' && children}
            </TabsContent>
            <TabsContent value="categories" className="h-full m-0 p-6">
              {activeTab === 'categories' && children}
            </TabsContent>
            <TabsContent value="rules" className="h-full m-0 p-6">
              {activeTab === 'rules' && children}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Right Sidebar */}
      {showRightSidebar && (
        <div className={cn(
          "fixed right-0 top-0 h-full w-80 bg-card border-l border-border transition-transform duration-300 z-10",
          showRightSidebar ? "translate-x-0" : "translate-x-full"
        )}>
          <div className="h-full overflow-auto">
            {rightSidebar}
          </div>
        </div>
      )}
    </div>
  );
};