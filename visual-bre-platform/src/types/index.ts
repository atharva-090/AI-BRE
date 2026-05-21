/**
 * TypeScript interfaces for all data models in the Visual BRE Platform
 * Based on the database schema and API requirements
 */

// Policy Models
export interface PolicyListItem {
  id: number;
  name: string;
  status: 'Draft' | 'Active' | 'Archived';
  last_modified: string;
  description?: string;
  created_at?: string;
}

// Alias for compatibility
export type Policy = PolicyListItem;

export interface CanvasNode {
  id: string;
  type: 'startNode' | 'ruleNode' | 'endNode';
  position: { x: number; y: number };
  data: Record<string, any>;
}

export interface CanvasEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  animated?: boolean;
  style?: Record<string, any>;
  label?: React.ReactNode;
  labelStyle?: Record<string, any>;
  markerEnd?: any; // Use any to match React Flow's EdgeMarkerType
  deletable?: boolean;
}

export interface PolicyDetail {
  id: number;
  name: string;
  description?: string;
  status: 'Draft' | 'Active' | 'Archived';
  canvas_json: {
    nodes: CanvasNode[];
    edges: CanvasEdge[];
  };
  created_at: string;
  updated_at: string;
}

// Rule Models
export interface Rule {
  id: number;
  name: string;
  pass_expression: string | null;
  fail_expression: string | null;
  // Backward compatibility
  expression?: string;
  description?: string;
  is_active: boolean;
  policy_id?: number | null;
  created_at?: string;
}

export interface RuleNodeData {
  ruleId: number;
  name: string;
  expression: string;
  passExpression?: string;  // Expression for Pass path
  failExpression?: string;  // Expression for Fail path
}

// Category and Attribute Models
export interface Category {
  id: number;
  name: string;
  description?: string;
  created_at: string;
}

export interface Attribute {
  id: number;
  category_id: number;
  name: string;
  data_type: 'number' | 'string' | 'boolean';
  description?: string;
  category_name: string; // Joined from categories table
}

// Rule Configuration Types
export type RuleOperator = '==' | '!=' | '>' | '<' | '>=' | '<=' | 'AND' | 'OR';

export interface RuleCondition {
  attributeId: number;
  operator: RuleOperator;
  value: string | number | boolean;
}

export interface RuleConfiguration {
  name: string;
  conditions: RuleCondition[];
  logicOperator?: 'AND' | 'OR';
}

// API Response Types
export interface ApiResponse<T> {
  data: T;
  message?: string;
  success: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Error Types
export interface ApiError {
  message: string;
  code?: string;
  details?: any;
}

// Chat Types (for future AI integration)
export interface ChatMessage {
  id: string;
  content: string;
  sender: 'user' | 'ai';
  timestamp: Date;
}

export interface ChatContext {
  screen: 'dashboard' | 'canvas' | 'categories';
  selectedPolicy?: number;
  selectedCategory?: number;
}