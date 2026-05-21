import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { ChatFAB, ChatWindow } from '@/components/chat';
import { useChat } from '@/hooks/useChat';

interface AppLayoutProps {
  children?: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);
  const { 
    isOpen: isChatOpen, 
    messages, 
    currentContext,
    currentPolicyId,
    isLoading,
    inputDisabled,
    toggleChat, 
    closeChat, 
    sendMessage,
    handleOptionClick
  } = useChat();

  const handleSidebarToggle = () => {
    setIsSidebarCollapsed(!isSidebarCollapsed);
  };

  return (
    <div className="h-screen bg-background text-foreground flex">
      <Sidebar 
        isCollapsed={isSidebarCollapsed}
        onToggle={handleSidebarToggle}
      />
      <main className="flex-1 overflow-hidden">
        {children || <Outlet />}
      </main>
      
      {/* AI Chat Components */}
      <ChatFAB
        isExpanded={isChatOpen}
        onToggle={toggleChat}
        currentContext={currentContext}
      />
      <ChatWindow
        isOpen={isChatOpen}
        onClose={closeChat}
        currentContext={currentContext}
        currentPolicyId={currentPolicyId}
        messages={messages}
        isLoading={isLoading}
        inputDisabled={inputDisabled}
        onSendMessage={sendMessage}
        onOptionClick={handleOptionClick}
      />
    </div>
  );
};