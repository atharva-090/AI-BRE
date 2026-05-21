import React from 'react';
import { Bot, User, Send, Sparkles, Loader2, Table, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { TypingIndicator } from './TypingIndicator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { ChatDisplayMessage } from '@/services/chatService';

interface ChatWindowProps {
  isOpen: boolean;
  onClose: () => void;
  currentContext: string;
  currentPolicyId: string | null;
  messages: ChatDisplayMessage[];
  isLoading: boolean;
  inputDisabled: boolean;
  onSendMessage?: (message: string) => void;
  onOptionClick?: (option: string) => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  isOpen,
  onClose,
  currentContext,
  currentPolicyId,
  messages,
  isLoading,
  inputDisabled,
  onSendMessage,
  onOptionClick
}) => {
  const [inputMessage, setInputMessage] = React.useState('');
  const scrollAreaRef = React.useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Auto-scroll to bottom when new messages arrive
  React.useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [messages]);

  const handleSendMessage = () => {
    if (inputMessage.trim() && onSendMessage && !inputDisabled && !isLoading) {
      onSendMessage(inputMessage.trim());
      setInputMessage('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleOptionClick = (option: string) => {
    if (onOptionClick) {
      onOptionClick(option);
    }
  };

  const getContextDisplayName = (context: string) => {
    switch (context) {
      case 'dashboard':
        return 'Dashboard';
      case 'canvas':
        return 'Policy Editor';
      case 'categories':
        return 'Categories & Attributes';
      case 'policies':
        return 'Policies';
      case 'analytics':
        return 'Analytics';
      case 'settings':
        return 'Settings';
      default:
        return context;
    }
  };

  const renderMessageContent = (message: ChatDisplayMessage) => {
    switch (message.displayType) {
      case 'options':
        return (
          <div className="space-y-3">
            <p className="whitespace-pre-wrap">{message.content}</p>
            <div className="flex flex-wrap gap-2">
              {message.options?.map((option, index) => (
                <Button
                  key={index}
                  variant="outline"
                  size="sm"
                  onClick={() => !message.optionsDisabled && handleOptionClick(option)}
                  disabled={message.optionsDisabled}
                  className={cn(
                    "text-xs transition-all duration-200",
                    message.optionsDisabled 
                      ? "opacity-50 cursor-not-allowed bg-muted text-muted-foreground" 
                      : "hover:bg-primary hover:text-primary-foreground"
                  )}
                >
                  {option}
                </Button>
              ))}
            </div>
            {message.optionsDisabled && (
              <p className="text-xs text-muted-foreground italic">
                Options are no longer available
              </p>
            )}
          </div>
        );
        
      case 'canvas_action':
        return (
          <div className="space-y-3">
            <p className="whitespace-pre-wrap">{message.content}</p>
            {message.canvasAction && (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-3">
                <div className="flex items-center gap-2 text-green-800 dark:text-green-400">
                  <Sparkles className="h-4 w-4" />
                  <span className="text-sm font-medium">Canvas Action Performed</span>
                </div>
                <div className="mt-2 text-sm text-green-700 dark:text-green-300">
                  {message.canvasAction.type === 'add_node' && (
                    <>
                      <p>✅ Rule "{message.canvasAction.node.data.label}" has been added to the canvas</p>
                      <p className="text-xs mt-1 opacity-75">
                        Position: ({message.canvasAction.node.position.x}, {message.canvasAction.node.position.y})
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        );
        
      case 'data':
        try {
          console.log('Rendering data message:', message.data);
          console.log('Data type in render:', typeof message.data);
          console.log('Is array in render:', Array.isArray(message.data));
          console.log('Data content:', JSON.stringify(message.data));
          
          // Data should already be processed as an array from useChat
          let processedData = message.data;
          
          // Additional safety check - if it's still a string, process it here
          if (typeof processedData === 'string') {
            console.log('Data is still a string in render, processing:', processedData);
            processedData = processedData.split(',').map(item => ({
              name: item.trim()
            }));
            console.log('Processed in render:', processedData);
          }
          
          // Safely check if data exists and is valid
          const hasValidData = processedData && Array.isArray(processedData) && processedData.length > 0;
          
          if (!hasValidData) {
            return (
              <div className="space-y-3">
                <p className="whitespace-pre-wrap">{message.content || 'No data available.'}</p>
              </div>
            );
          }

          // Get the first row to determine columns
          const firstRow = processedData[0];
          const columns = Object.keys(firstRow);

          return (
            <div className="space-y-3">
              {message.content && (
                <p className="whitespace-pre-wrap">{message.content}</p>
              )}
              <div className="border rounded-lg overflow-hidden bg-card shadow-sm">
                <div className="bg-muted px-3 py-2 border-b flex items-center gap-2">
                  <Table className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold">Data Results ({processedData.length} {processedData.length === 1 ? 'item' : 'items'})</span>
                </div>
                <div className="max-h-64 overflow-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead className="bg-muted/50 sticky top-0 z-10">
                      <tr>
                        {columns.map((key) => (
                          <th key={key} className="px-4 py-2 text-left font-semibold text-foreground border-b capitalize whitespace-nowrap">
                            {key.replace(/_/g, ' ')}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {processedData.map((row, index) => (
                        <tr key={index} className="border-b last:border-b-0 hover:bg-muted/30 transition-colors">
                          {columns.map((key) => {
                            const value = row[key];
                            let displayValue = '-';
                            
                            if (value !== null && value !== undefined) {
                              if (typeof value === 'object') {
                                displayValue = JSON.stringify(value);
                              } else {
                                displayValue = String(value);
                              }
                            }
                            
                            return (
                              <td key={key} className="px-4 py-3 text-foreground/90">
                                {displayValue}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        } catch (error) {
          console.error('Error rendering data grid:', error);
          return (
            <div className="space-y-3">
              <p className="text-destructive">Error displaying data. Please try again.</p>
            </div>
          );
        }
        
      case 'policy_navigation':
        return (
          <div className="space-y-3">
            <p className="whitespace-pre-wrap">{message.content}</p>
            {message.policyId && (
              <Button
                onClick={() => {
                  navigate(`/policies/${message.policyId}/edit?animate=true`);
                  onClose();
                }}
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg"
              >
                <Sparkles className="h-4 w-4 mr-2" />
                View Policy
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            )}
          </div>
        );
        
      default:
        return <p className="whitespace-pre-wrap">{message.content}</p>;
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent 
        side="right" 
        className="w-[400px] sm:w-[500px] flex flex-col p-0 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right"
      >
        <SheetHeader className="p-6 pb-4 border-b">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <SheetTitle className="text-left">AI Assistant</SheetTitle>
              <SheetDescription className="text-left">
                Get help with your business rules
              </SheetDescription>
            </div>
          </div>
          
          {/* Context indicator */}
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            <span className="text-sm text-muted-foreground">Current context:</span>
            <Badge variant="secondary" className="text-xs">
              {getContextDisplayName(currentContext)}
            </Badge>
            {currentPolicyId && (
              <>
                <span className="text-sm text-muted-foreground">•</span>
                <Badge variant="outline" className="text-xs">
                  Policy: {currentPolicyId}
                </Badge>
              </>
            )}
          </div>
        </SheetHeader>

        {/* Messages area */}
        <ScrollArea ref={scrollAreaRef} className="flex-1 p-6">
          <div className="space-y-4">
            {messages.length === 0 ? (
              <div className="text-center py-8">
                <Bot className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground mb-2">
                  Hi! I'm your AI assistant for the BRE platform.
                </p>
                <p className="text-sm text-muted-foreground">
                  I can help you create policies, understand rules, and navigate the platform.
                </p>
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "flex gap-3 animate-in slide-in-from-bottom-2 duration-300",
                    message.sender === 'user' ? "justify-end" : "justify-start"
                  )}
                >
                  {message.sender === 'ai' && (
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 flex-shrink-0">
                      <Bot className="h-4 w-4 text-primary" />
                    </div>
                  )}
                  
                  <div
                    className={cn(
                      "max-w-[80%] rounded-lg px-4 py-2 text-sm",
                      message.sender === 'user'
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {renderMessageContent(message)}
                    <p className="text-xs opacity-70 mt-1">
                      {message.timestamp.toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </p>
                  </div>
                  
                  {message.sender === 'user' && (
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-secondary flex-shrink-0">
                      <User className="h-4 w-4 text-secondary-foreground" />
                    </div>
                  )}
                </div>
              ))
            )}
            
            {/* Typing indicator when loading */}
            {isLoading && (
              <TypingIndicator />
            )}
          </div>
        </ScrollArea>

        {/* Input area */}
        <div className="p-6 pt-4 border-t">
          <div className="flex gap-2">
            <Input
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={
                inputDisabled 
                  ? "Please select an option above..." 
                  : "Ask me anything about your business rules..."
              }
              className="flex-1"
              disabled={inputDisabled || isLoading}
            />
            <Button 
              onClick={handleSendMessage}
              disabled={!inputMessage.trim() || inputDisabled || isLoading}
              size="icon"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            {inputDisabled 
              ? "Input disabled - please choose from the options above"
              : "Press Enter to send, Shift+Enter for new line"
            }
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
};