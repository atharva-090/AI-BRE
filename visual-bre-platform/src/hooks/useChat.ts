import React from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { ChatService, type ChatDisplayMessage } from '@/services/chatService';

export type ContextType = 'dashboard' | 'canvas' | 'categories' | 'policies' | 'analytics' | 'settings';

export const useChat = () => {
  const location = useLocation();
  const params = useParams();
  const [isOpen, setIsOpen] = React.useState(false);
  const [messages, setMessages] = React.useState<ChatDisplayMessage[]>([]);
  const [stepStatus, setStepStatus] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(false);
  const [inputDisabled, setInputDisabled] = React.useState(false);
  
  const chatService = ChatService.getInstance();

  // Determine current context based on route
  const getCurrentContext = (): ContextType => {
    const path = location.pathname;
    
    if (path === '/' || path === '/dashboard') {
      return 'dashboard';
    } else if (path.startsWith('/policies') && (path.includes('/edit') || path.includes('/new'))) {
      return 'canvas';
    } else if (path.startsWith('/policies')) {
      return 'policies';
    } else if (path.startsWith('/categories')) {
      return 'categories';
    } else if (path.startsWith('/analytics')) {
      return 'analytics';
    } else if (path.startsWith('/settings')) {
      return 'settings';
    }
    
    return 'dashboard';
  };

  // Get current policy ID if in policy editor
  const getCurrentPolicyId = (): number | null => {
    const path = location.pathname;
    if (path.startsWith('/policies/') && (path.includes('/edit') || path.includes('/new'))) {
      // First try to get from global context (set by PolicyEditor)
      const globalCanvasContext = (window as any).__chatContext;
      if (globalCanvasContext?.policyId) {
        return globalCanvasContext.policyId;
      }
      
      // Fallback to URL params
      const policyId = params.policyId;
      return policyId ? parseInt(policyId, 10) : null;
    }
    return null;
  };

  const currentContext = getCurrentContext();
  const currentPolicyId = getCurrentPolicyId();

  const toggleChat = () => {
    setIsOpen(!isOpen);
  };

  const closeChat = () => {
    setIsOpen(false);
  };

  const sendMessage = async (content: string) => {
    if (isLoading) return;

    // Disable all previous option buttons
    setMessages(prev => prev.map(msg => 
      msg.displayType === 'options' ? { ...msg, optionsDisabled: true } : msg
    ));

    // Add user message to UI immediately
    const userMessage = chatService.createDisplayMessage(content, 'user');
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      // Prepare API request with canvas context (only rightmost node)
      const chatHistory = chatService.formatChatHistory(messages);
      
      // Find rightmost node if in canvas context
      let rightmostNode = null;
      const globalCanvasContext = (window as any).__chatContext;
      
      if (currentContext === 'canvas' && globalCanvasContext?.existingNodes && globalCanvasContext.existingNodes.length > 0) {
        rightmostNode = globalCanvasContext.existingNodes.reduce((rightmost: any, node: any) => 
          node.position.x > rightmost.position.x ? node : rightmost
        );
      }
      
      const apiRequest = {
        message: content,
        step_status: stepStatus,
        chat_history: chatHistory,
        policy_id: currentPolicyId,
        context: currentContext === 'canvas' ? {
          rightmost_node: rightmostNode,
          policy_id: currentPolicyId
        } : undefined,
      };

      console.log('Sending API request:', apiRequest);
      console.log('Current context:', currentContext);
      console.log('Current policy ID:', currentPolicyId);
      console.log('Current path:', location.pathname);
      console.log('URL params:', params);
      console.log('Global canvas context:', globalCanvasContext);
      console.log('Rightmost node:', rightmostNode);

      // Send to API
      const response = await chatService.sendMessage(apiRequest);
      
      console.log('Chat API Response:', response); // Debug log
      
      // Validate response
      if (!response || typeof response.display_status !== 'number') {
        throw new Error('Invalid response format from API');
      }
      
      // Update step status
      setStepStatus(response.step_status || 0);

      // Create AI response message based on display_status
      let aiMessage: ChatDisplayMessage;
      
      switch (response.display_status) {
        case 0: // Plain text message
          aiMessage = chatService.createDisplayMessage(
            response.message || 'No response received.',
            'ai',
            'text'
          );
          setInputDisabled(false);
          break;
          
        case 1: // Display options/buttons
          const options = response.options ? response.options.split(',').map(opt => opt.trim()) : [];
          aiMessage = chatService.createDisplayMessage(
            response.message || 'Please choose an option:',
            'ai',
            'options',
            options
          );
          setInputDisabled(true); // Disable input when options are shown
          break;
          
        case 2: // Display data grid
          console.log('Creating data grid message with data:', response.data);
          console.log('Data type:', typeof response.data);
          console.log('Is array:', Array.isArray(response.data));
          
          // Data should already be processed by ChatService
          aiMessage = chatService.createDisplayMessage(
            response.message || 'Here is the requested data:',
            'ai',
            'data',
            undefined,
            response.data
          );
          setInputDisabled(false);
          break;
          
        case 3: // Canvas action (rule creation only)
          console.log('Creating canvas action message:', response.canvas_action);
          
          // Only handle add_node actions for rule creation
          if (response.canvas_action?.type === 'add_node') {
            const globalCanvasContext = (window as any).__chatContext;
            if (globalCanvasContext?.onCanvasAction) {
              globalCanvasContext.onCanvasAction(response.canvas_action);
            }
          }
          
          aiMessage = chatService.createDisplayMessage(
            response.message || 'Rule created successfully!',
            'ai',
            'canvas_action',
            undefined,
            undefined,
            false,
            response.canvas_action
          );
          setInputDisabled(false);
          break;
          
        case 4: // Policy navigation button
          console.log('Creating policy navigation message:', response.policy_id, response.policy_name);
          
          aiMessage = chatService.createDisplayMessage(
            response.message || 'Policy created successfully!',
            'ai',
            'policy_navigation',
            undefined,
            undefined,
            false,
            undefined,
            response.policy_id,
            response.policy_name
          );
          setInputDisabled(false);
          break;
          
        default:
          console.warn('Unknown display_status:', response.display_status);
          aiMessage = chatService.createDisplayMessage(
            response.message || 'Unexpected response format.',
            'ai',
            'text'
          );
          setInputDisabled(false);
      }

      console.log('Created AI message:', aiMessage); // Debug log
      setMessages(prev => [...prev, aiMessage]);
      
    } catch (error) {
      console.error('Error sending message:', error);
      console.error('Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined
      });
      
      const errorMessage = chatService.createDisplayMessage(
        `Chat Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'ai',
        'text'
      );
      setMessages(prev => [...prev, errorMessage]);
      setInputDisabled(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOptionClick = (option: string) => {
    sendMessage(option);
  };

  // Reset state when step_status becomes 0
  React.useEffect(() => {
    if (stepStatus === 0) {
      setInputDisabled(false);
    }
  }, [stepStatus]);

  return {
    isOpen,
    messages,
    currentContext,
    currentPolicyId,
    isLoading,
    inputDisabled,
    toggleChat,
    closeChat,
    sendMessage,
    handleOptionClick,
  };
};