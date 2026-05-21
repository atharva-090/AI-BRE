import React from 'react';
import { Bot } from 'lucide-react';
import { cn } from '@/lib/utils';

export const TypingIndicator: React.FC = () => {
  return (
    <div className="flex gap-3 animate-in slide-in-from-bottom-2 duration-300">
      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 flex-shrink-0">
        <Bot className="h-4 w-4 text-primary" />
      </div>
      
      <div className="bg-muted text-muted-foreground rounded-lg px-4 py-3 max-w-[80%]">
        <div className="flex items-center gap-1">
          <span className="text-sm">AI is thinking</span>
          <div className="flex gap-1 ml-2">
            <div 
              className={cn(
                "w-2 h-2 bg-current rounded-full opacity-60",
                "animate-bounce"
              )}
              style={{ animationDelay: '0ms', animationDuration: '1.4s' }}
            />
            <div 
              className={cn(
                "w-2 h-2 bg-current rounded-full opacity-60",
                "animate-bounce"
              )}
              style={{ animationDelay: '200ms', animationDuration: '1.4s' }}
            />
            <div 
              className={cn(
                "w-2 h-2 bg-current rounded-full opacity-60",
                "animate-bounce"
              )}
              style={{ animationDelay: '400ms', animationDuration: '1.4s' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};