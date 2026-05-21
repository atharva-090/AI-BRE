# Design Document

## Overview

The AI-Powered Visual BRE Platform is a React-based web application that provides an intuitive interface for managing business rules through visual canvas editing. The system follows a component-driven architecture using shadcn/ui components with a dark-mode-first design philosophy. The application focuses on data fetching and display functionality, with a foundation for future AI integration and data persistence capabilities.

## Architecture

### Frontend Technology Stack
- **Framework:** React 18 with TypeScript
- **UI Library:** shadcn/ui components with Tailwind CSS
- **Canvas Library:** React Flow for the visual policy editor
- **State Management:** React Query (TanStack Query) for server state, Zustand for client state
- **Routing:** React Router v6
- **Icons:** Lucide React icons
- **Animations:** Framer Motion for smooth transitions

### Backend Integration
- **API Communication:** RESTful API endpoints with fetch/axios
- **Data Format:** JSON responses from PostgreSQL database
- **Policy Persistence:** Full CRUD operations for policies including canvas_json
- **Read-Only Data:** Categories, attributes, and rules are fetched but not created/modified
- **Authentication:** JWT-based (foundation for future implementation)

## Components and Interfaces

### Core Layout Components

#### 1. AppLayout Component
```typescript
interface AppLayoutProps {
  children: React.ReactNode;
}
```
- Provides the main application shell
- Handles global navigation and theme switching
- Manages the AI chat FAB positioning

#### 2. Sidebar Component
```typescript
interface SidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
  currentPath: string;
}
```
- Collapsible navigation with icons and labels
- Navigation items: Dashboard, Policies, Categories & Attributes, Analytics, Settings
- User profile section at bottom

#### 3. Dashboard Layout
```typescript
interface DashboardLayoutProps {
  activeTab: 'policies' | 'categories';
  onTabChange: (tab: string) => void;
}
```
- Three-column layout with tabbed interface
- Contextual right sidebar that slides in when items are selected

### Policy Management Components

#### 4. PolicyTable Component
```typescript
interface Policy {
  id: number;
  name: string;
  status: 'Draft' | 'Active' | 'Archived';
  last_modified: string;
}

interface PolicyTableProps {
  policies: Policy[];
  onEdit: (policyId: number) => void;
  onDelete: (policyId: number) => void;
  onTest: (policyId: number) => void;
}
```
- Displays policies in a shadcn/ui Table
- Includes search and filter functionality
- Action buttons for edit, test, and delete operations

#### 5. PolicyCanvas Component
```typescript
interface CanvasNode {
  id: string;
  type: 'startNode' | 'ruleNode' | 'endNode';
  position: { x: number; y: number };
  data: Record<string, any>;
}

interface CanvasEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

interface PolicyCanvasProps {
  policyId: number;
  initialNodes: CanvasNode[];
  initialEdges: CanvasEdge[];
  availableRules: Rule[];
}
```
- React Flow-based infinite canvas
- Drag-and-drop functionality for nodes
- Real-time connection drawing between nodes

### Node Components

#### 6. RuleNode Component
```typescript
interface RuleNodeData {
  ruleId: number;
  name: string;
  expression: string;
}

interface RuleNodeProps {
  data: RuleNodeData;
  selected: boolean;
}
```
- Custom React Flow node with three output handles
- Displays rule name and expression summary
- Handles: Pass (green), Fail (red), Not Sure (yellow)

#### 7. NodesPalette Component
```typescript
interface Rule {
  id: number;
  name: string;
  expression: string;
  description?: string;
}

interface NodesPaletteProps {
  availableRules: Rule[];
  onNodeDrag: (nodeType: string, ruleData?: Rule) => void;
}
```
- Left sidebar in canvas editor
- Draggable Start, End, and Rule nodes
- Displays rule information with tooltips

### Configuration Components

#### 8. RuleConfigPanel Component
```typescript
interface Attribute {
  id: number;
  name: string;
  category_name: string;
  data_type: 'number' | 'string' | 'boolean';
}

type RuleOperator = '==' | '!=' | '>' | '<' | '>=' | '<=' | 'AND' | 'OR';

interface RuleConfigPanelProps {
  selectedNode: CanvasNode | null;
  attributes: Attribute[];
  onRuleUpdate: (nodeId: string, config: any) => void;
}
```
- Context-aware right sidebar in canvas editor
- Rule logic builder with dropdowns for attributes and specific operators (==, !=, >, <, >=, <=, AND, OR)
- Prevents syntax errors through guided UI with predefined operator set

### Data Management Components

#### 9. CategoryAttributeView Component
```typescript
interface Category {
  id: number;
  name: string;
  description?: string;
}

interface Attribute {
  id: number;
  category_id: number;
  name: string;
  data_type: 'number' | 'string' | 'boolean';
  description?: string;
}

interface CategoryAttributeViewProps {
  categories: Category[];
  selectedCategoryId: number | null;
  onCategorySelect: (categoryId: number) => void;
}
```
- Two-panel layout for categories and attributes
- Category selection updates attribute display
- Read-only view for existing data

### AI Chat Components

#### 10. ChatFAB Component
```typescript
interface ChatFABProps {
  isExpanded: boolean;
  onToggle: () => void;
  currentContext: 'dashboard' | 'canvas' | 'categories';
}
```
- Floating action button with glow animation
- Context-aware positioning and behavior
- Smooth expand/collapse transitions

#### 11. ChatWindow Component
```typescript
interface ChatMessage {
  id: string;
  content: string;
  sender: 'user' | 'ai';
  timestamp: Date;
}

interface ChatWindowProps {
  isOpen: boolean;
  onClose: () => void;
  currentContext: string;
  messages: ChatMessage[];
}
```
- Expandable chat interface using shadcn/ui Sheet
- Context display for current screen
- Foundation for future AI integration

## Data Models

### Frontend Data Structures

#### Policy Model (Dashboard)
```typescript
interface PolicyListItem {
  id: number;
  name: string;
  status: 'Draft' | 'Active' | 'Archived';
  last_modified: string;
}
```

#### Policy Model (Canvas Editor)
```typescript
interface PolicyDetail {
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
```

#### Rule Model
```typescript
interface Rule {
  id: number;
  name: string;
  expression: string;
  description?: string;
  is_active: boolean;
}
```

#### Category and Attribute Models
```typescript
interface Category {
  id: number;
  name: string;
  description?: string;
  created_at: string;
}

interface Attribute {
  id: number;
  category_id: number;
  name: string;
  data_type: 'number' | 'string' | 'boolean';
  description?: string;
  category_name: string; // Joined from categories table
}
```

## Error Handling

### API Error Handling Strategy
- **Network Errors:** Display toast notifications with retry options
- **404 Errors:** Redirect to appropriate fallback pages
- **Validation Errors:** Show inline error messages in forms
- **Loading States:** Skeleton components and loading spinners
- **Empty States:** Informative empty state components with action suggestions

### Canvas Error Handling
- **Invalid Connections:** Prevent invalid node connections with visual feedback
- **Missing Data:** Display placeholder content when canvas_json is empty
- **Node Positioning:** Auto-layout for nodes with invalid positions
- **Zoom/Pan Limits:** Constrain canvas navigation within reasonable bounds

## Testing Strategy

### Unit Testing
- **Component Testing:** React Testing Library for all UI components
- **Hook Testing:** Custom hooks for data fetching and state management
- **Utility Testing:** Canvas manipulation and data transformation functions
- **Mock Data:** Comprehensive mock data sets for all API responses

### Integration Testing
- **API Integration:** Mock API responses for data fetching scenarios
- **Canvas Interactions:** Test node creation, connection, and manipulation
- **Navigation Flow:** Test routing between dashboard and canvas editor
- **State Management:** Test data flow between components

### Visual Testing
- **Component Storybook:** Stories for all reusable components
- **Theme Testing:** Verify dark/light mode consistency
- **Responsive Testing:** Test layouts across different screen sizes
- **Animation Testing:** Verify smooth transitions and interactions

### Performance Testing
- **Canvas Performance:** Test with large numbers of nodes and connections
- **Data Loading:** Test with large datasets and slow network conditions
- **Memory Usage:** Monitor for memory leaks in long-running sessions
- **Bundle Size:** Optimize for fast initial load times

## Implementation Phases

### Phase 1: Core Infrastructure
1. Set up React project with TypeScript and shadcn/ui
2. Implement basic routing and layout components
3. Set up React Query for data fetching
4. Create mock API endpoints for development

### Phase 2: Dashboard Implementation
1. Build policy table with search and filtering
2. Implement category/attribute two-panel view
3. Add contextual sidebar functionality
4. Create empty states and loading components

### Phase 3: Canvas Editor Foundation
1. Integrate React Flow for canvas functionality
2. Create basic node types (Start, End, Rule)
3. Implement drag-and-drop from nodes palette
4. Add zoom, pan, and selection controls

### Phase 4: Rule Configuration
1. Build rule configuration panel
2. Implement attribute selection dropdowns
3. Add operator and value input components
4. Create rule expression preview

### Phase 5: AI Chat Foundation
1. Implement floating action button
2. Create expandable chat window
3. Add context awareness system
4. Prepare webhook integration points

### Phase 6: Policy Persistence
1. Implement policy creation API integration
2. Add policy update functionality with canvas_json saving
3. Implement policy deletion with confirmation
4. Add auto-save functionality for canvas changes

### Phase 7: Polish and Optimization
1. Add animations and micro-interactions
2. Implement comprehensive error handling
3. Optimize performance for large datasets
4. Add accessibility features and keyboard navigation