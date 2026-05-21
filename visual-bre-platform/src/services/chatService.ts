export interface ChatApiRequest {
  message: string;
  step_status: number;
  chat_history: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;
  policy_id?: string | number | null;
  context?: {
    rightmost_node?: { id: string; position: { x: number; y: number }; type: string; data: any };
    policy_id?: string | number | null;
  };
}

export interface ChatApiResponse {
  message?: string;
  data?: Array<Record<string, any>>;
  options?: string;
  display_status: number;
  step_status: number;
  policy_id?: number;
  policy_name?: string;
  canvas_action?: {
    type: 'add_node';
    node: {
      id: string;
      type: 'ruleNode';
      position: { x: number; y: number };
      data: {
        label: string;
        expression: string;
        category: string;
        ruleId: number;
      };
    };
    animation?: {
      type: string;
      duration: number;
      highlight?: boolean;
      highlight_duration?: number;
    };
  };
}

export interface ChatDisplayMessage {
  id: string;
  content: string;
  sender: 'user' | 'ai';
  timestamp: Date;
  displayType: 'text' | 'options' | 'data' | 'canvas_action' | 'policy_navigation';
  options?: string[];
  data?: Array<Record<string, any>>;
  optionsDisabled?: boolean;
  policyId?: number;
  policyName?: string;
  canvasAction?: {
    type: 'add_node';
    node: {
      id: string;
      type: 'ruleNode';
      position: { x: number; y: number };
      data: {
        label: string;
        expression: string;
        category: string;
        ruleId: number;
      };
    };
    animation?: {
      type: string;
      duration: number;
      highlight?: boolean;
      highlight_duration?: number;
    };
  };
}

const CHAT_API_URL = 'http://localhost:5678/webhook/1a3b6274-6b5f-4852-a3f6-718f40b9da39';

export class ChatService {
  private static instance: ChatService;

  static getInstance(): ChatService {
    if (!ChatService.instance) {
      ChatService.instance = new ChatService();
    }
    return ChatService.instance;
  }

  async sendMessage(request: ChatApiRequest): Promise<ChatApiResponse> {
    try {
      const response = await fetch(CHAT_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      let data = await response.json();

      console.log('Raw API response:', data); // Debug log

      // Handle case where backend returns an array with the response object inside
      if (Array.isArray(data) && data.length > 0) {
        data = data[0];
      }

      // Validate the response has required fields
      if (!data || typeof data.display_status !== 'number') {
        console.error('Invalid response format:', data);
        throw new Error('Invalid response format from API');
      }

      // Ensure data field is an array if display_status is 2
      if (data.display_status === 2 && data.data) {
        if (!Array.isArray(data.data)) {
          // If it's a comma-separated string, split it into proper array format
          if (typeof data.data === 'string') {
            console.log('Converting comma-separated string to array:', data.data);
            data.data = data.data.split(',').map((item: string) => ({
              name: item.trim()
            }));
          } else {
            console.warn('data field is not an array, converting:', data.data);
            data.data = [data.data];
          }
        }

        console.log('Processed data array:', data.data);
      }

      return data;
    } catch (error) {
      console.error('Chat API error:', error);
      console.error('Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        url: CHAT_API_URL
      });

      // Return a fallback response
      return {
        message: `API Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        display_status: 0,
        step_status: 0,
      };
    }
  }

  formatChatHistory(messages: ChatDisplayMessage[]): Array<{ role: 'user' | 'assistant'; content: string }> {
    // Get last 10 messages for context
    return messages
      .slice(-10)
      .map(msg => ({
        role: msg.sender === 'user' ? 'user' as const : 'assistant' as const,
        content: msg.content,
      }));
  }

  createDisplayMessage(
    content: string,
    sender: 'user' | 'ai',
    displayType: 'text' | 'options' | 'data' | 'canvas_action' | 'policy_navigation' = 'text',
    options?: string[],
    data?: Array<Record<string, any>>,
    optionsDisabled?: boolean,
    canvasAction?: any,
    policyId?: number,
    policyName?: string
  ): ChatDisplayMessage {
    console.log('Creating display message with data:', data);
    console.log('Data type in createDisplayMessage:', typeof data);

    return {
      id: `${sender}-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
      content,
      sender,
      timestamp: new Date(),
      displayType,
      options,
      data,
      optionsDisabled: optionsDisabled || false,
      canvasAction,
      policyId,
      policyName,
    };
  }
}