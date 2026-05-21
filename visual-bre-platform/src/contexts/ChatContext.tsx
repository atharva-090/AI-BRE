import React, { createContext, useContext, useState } from 'react';

interface CanvasNode {
  id: string;
  position: { x: number; y: number };
  type: string;
  data: any;
}

interface ChatContextType {
  canvasContext: {
    existingNodes: CanvasNode[];
    onCanvasAction?: (action: any) => void;
  } | null;
  setCanvasContext: (context: { existingNodes: CanvasNode[]; onCanvasAction?: (action: any) => void } | null) => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [canvasContext, setCanvasContext] = useState<{
    existingNodes: CanvasNode[];
    onCanvasAction?: (action: any) => void;
  } | null>(null);

  return (
    <ChatContext.Provider value={{ canvasContext, setCanvasContext }}>
      {children}
    </ChatContext.Provider>
  );
};

export const useChatContext = () => {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error('useChatContext must be used within a ChatProvider');
  }
  return context;
};