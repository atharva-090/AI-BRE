import React from 'react';
import { MessageCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ContextType } from '@/hooks/useChat';

interface ChatFABProps {
  isExpanded: boolean;
  onToggle: () => void;
  currentContext: ContextType;
}

export const ChatFAB: React.FC<ChatFABProps> = ({
  isExpanded,
  onToggle,
  currentContext
}) => {
  return (
    <div className="fixed bottom-6 right-6 z-50">
      <Button
        onClick={onToggle}
        size="lg"
        className={cn(
          "h-14 w-14 rounded-full shadow-lg transition-all duration-300 ease-in-out",
          "bg-primary hover:bg-primary/90 text-primary-foreground",
          "hover:scale-110 active:scale-95",
          "ring-2 ring-primary/20 hover:ring-primary/40",
          "focus:outline-none focus:ring-4 focus:ring-primary/30",
          !isExpanded && "animate-pulse hover:animate-none",
          isExpanded && "bg-destructive hover:bg-destructive/90 animate-none scale-110"
        )}
        aria-label={isExpanded ? "Close AI Chat" : "Open AI Chat"}
      >
        <div className="relative">
          {isExpanded ? (
            <X className="h-6 w-6 transition-transform duration-200" />
          ) : (
            <MessageCircle className="h-6 w-6 transition-transform duration-200" />
          )}
          
          {/* Glow effect */}
          <div className={cn(
            "absolute inset-0 rounded-full transition-opacity duration-300",
            "bg-primary/20 blur-md -z-10",
            isExpanded ? "opacity-0" : "opacity-100"
          )} />
        </div>
      </Button>
      
      {/* Context indicator */}
      {!isExpanded && (
        <div className="absolute -top-2 -right-2 bg-secondary text-secondary-foreground text-xs px-2 py-1 rounded-full border shadow-sm">
          {currentContext}
        </div>
      )}
    </div>
  );
};