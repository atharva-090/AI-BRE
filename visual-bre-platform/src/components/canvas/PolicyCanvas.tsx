import React, { useCallback, useState, useEffect, useRef } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  BackgroundVariant,
  Panel,
  ConnectionMode,
  MarkerType,
} from '@xyflow/react';
import type { Connection, Edge, Node, XYPosition, OnConnect, IsValidConnection } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { CanvasNode, CanvasEdge, PolicyDetail, Rule } from '@/types';
import { CanvasToolbar } from './CanvasToolbar';
import { StartNode, RuleNode, EndNode } from './nodes';
import { CustomConnectionLine } from './CustomConnectionLine';
import { ConnectionInfoPanel } from './ConnectionInfoPanel';
import { CustomEdge } from './CustomEdge';
import { ConnectionValidationTooltip } from './ConnectionValidationTooltip';
import { reconstructCanvasFromPolicy, convertToReactFlowFormat } from '@/lib/canvasUtils';

interface PolicyCanvasProps {
  policyId?: number;
  policy?: PolicyDetail | null;
  initialNodes?: CanvasNode[];
  initialEdges?: CanvasEdge[];
  onNodesChange?: (nodes: Node[]) => void;
  onEdgesChange?: (edges: Edge[]) => void;
  onNodeDrop?: (nodeType: string, position: XYPosition, ruleData?: Rule) => void;
  onCanvasDataChange?: (nodes: Node[], edges: Edge[]) => void;
  autoAnimate?: boolean;
  onAnimationComplete?: () => void;
}

// Define custom node types
const nodeTypes = {
  startNode: StartNode,
  ruleNode: RuleNode,
  endNode: EndNode,
};

// Define custom edge types
const edgeTypes = {
  default: CustomEdge,
};

// Sample nodes for demonstration
const sampleNodes: CanvasNode[] = [
  {
    id: '1',
    type: 'startNode',
    position: { x: 50, y: 200 },
    data: { label: 'Start Application' },
  },
  {
    id: '2',
    type: 'ruleNode',
    position: { x: 300, y: 200 },
    data: { 
      label: 'Income Check',
      expression: 'annual_income >= 50000',
      category: 'Employment Information'
    },
  },
  {
    id: '3',
    type: 'ruleNode',
    position: { x: 600, y: 100 },
    data: { 
      label: 'Credit Score',
      expression: 'credit_score >= 650',
      category: 'Financial Information'
    },
  },
  {
    id: '4',
    type: 'ruleNode',
    position: { x: 600, y: 300 },
    data: { 
      label: 'Property Value',
      expression: 'property_value >= 200000',
      category: 'Property Details'
    },
  },
  {
    id: '5',
    type: 'endNode',
    position: { x: 900, y: 100 },
    data: { 
      label: 'Approved',
      result: 'eligible',
      description: 'Loan application approved'
    },
  },
  {
    id: '6',
    type: 'endNode',
    position: { x: 900, y: 300 },
    data: { 
      label: 'Rejected',
      result: 'not-eligible',
      description: 'Application does not meet requirements'
    },
  },
];

// Sample edges for demonstration
const sampleEdges: CanvasEdge[] = [
  {
    id: 'e1-2',
    source: '1',
    target: '2',
    animated: true,
    style: { stroke: '#3b82f6', strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#3b82f6' },
    deletable: true,
  },
  {
    id: 'e2-3',
    source: '2',
    target: '3',
    sourceHandle: 'pass',
    animated: true,
    style: { stroke: '#10b981', strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#10b981' },
    deletable: true,
  },
  {
    id: 'e2-4',
    source: '2',
    target: '4',
    sourceHandle: 'fail',
    animated: true,
    style: { stroke: '#ef4444', strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#ef4444' },
    deletable: true,
  },
  {
    id: 'e3-5',
    source: '3',
    target: '5',
    sourceHandle: 'pass',
    animated: true,
    style: { stroke: '#10b981', strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#10b981' },
    deletable: true,
  },
  {
    id: 'e3-6',
    source: '3',
    target: '6',
    sourceHandle: 'fail',
    animated: true,
    style: { stroke: '#ef4444', strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#ef4444' },
    deletable: true,
  },
  {
    id: 'e4-6',
    source: '4',
    target: '6',
    sourceHandle: 'fail',
    animated: true,
    style: { stroke: '#ef4444', strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#ef4444' },
    deletable: true,
  },
];

export const PolicyCanvas: React.FC<PolicyCanvasProps> = ({
  policyId,
  policy,
  initialNodes = [],
  initialEdges = [],
  onNodesChange,
  onEdgesChange,
  onNodeDrop,
  onCanvasDataChange,
  autoAnimate = false,
  onAnimationComplete,
}) => {
  // Track webhook calls to prevent duplicates
  const webhookCallsRef = React.useRef<Set<string>>(new Set());

  // Canvas reconstruction from stored canvas_json data
  // Requirements: 5.3 - Reconstruct canvas from fetched JSON data
  const canvasData = React.useMemo(() => {
    // If policy exists, reconstruct from policy data
    if (policy) {
      const reconstructed = reconstructCanvasFromPolicy(policy);
      
      console.log('=== CANVAS RECONSTRUCTION ===');
      console.log('Policy ID:', policyId);
      console.log('Reconstructed nodes:', reconstructed.nodes.length);
      console.log('Reconstructed edges:', reconstructed.edges.length);
      console.log('Edges detail:', reconstructed.edges.map(e => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle
      })));
      console.log('Is valid:', reconstructed.isValid);
      
      // Log any reconstruction errors for debugging
      if (!reconstructed.isValid) {
        console.warn('Canvas reconstruction errors:', reconstructed.errors);
      }
      console.log('=== END CANVAS RECONSTRUCTION ===');
      
      // Add policyId to end nodes
      const nodesWithPolicyId = reconstructed.nodes.map(node => ({
        ...node,
        data: {
          ...node.data,
          ...(node.type === 'endNode' && policyId ? { policyId, nodeId: node.id } : {})
        }
      }));
      
      return {
        nodes: nodesWithPolicyId,
        edges: reconstructed.edges,
        isValid: reconstructed.isValid
      };
    }
    
    // If initialNodes/initialEdges provided, use them
    if (initialNodes.length > 0 || initialEdges.length > 0) {
      return {
        nodes: initialNodes,
        edges: initialEdges,
        isValid: true
      };
    }
    
    // For demo/development when no policyId, use sample data
    if (!policyId) {
      return {
        nodes: sampleNodes,
        edges: sampleEdges,
        isValid: true
      };
    }
    
    // Empty canvas for new policies
    return {
      nodes: [],
      edges: [],
      isValid: true
    };
  }, [policy, initialNodes, initialEdges, policyId]);

  // Convert to React Flow format
  const reactFlowData = React.useMemo(() => {
    return convertToReactFlowFormat(canvasData);
  }, [canvasData]);
  
  const [nodes, setNodes, onNodesChangeInternal] = useNodesState(reactFlowData.nodes);
  const [edges, setEdges, onEdgesChangeInternal] = useEdgesState(reactFlowData.edges);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [isPreparingAnimation, setIsPreparingAnimation] = useState(autoAnimate);

  // Update canvas when policy data changes (canvas reconstruction)
  // Requirements: 5.3 - Reconstruct canvas from fetched JSON data
  useEffect(() => {
    if (policy) {
      const reconstructed = reconstructCanvasFromPolicy(policy);
      const reactFlowFormat = convertToReactFlowFormat(reconstructed);
      
      setNodes(reactFlowFormat.nodes);
      setEdges(reactFlowFormat.edges);
      
      // Log reconstruction status
      if (!reconstructed.isValid) {
        console.warn('Canvas reconstruction had errors:', reconstructed.errors);
      }
    }
  }, [policy, setNodes, setEdges]);
  const [selectedEdge, setSelectedEdge] = useState<Edge | null>(null);
  const [colorMode, setColorMode] = useState<'light' | 'dark'>('light');
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'valid' | 'invalid' | null>(null);
  const [validationMessage, setValidationMessage] = useState<string>('');
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null);
  
  // Animation state
  const [isAnimating, setIsAnimating] = useState(false);
  const [animationProgress, setAnimationProgress] = useState({ current: 0, total: 0 });
  const [originalNodes, setOriginalNodes] = useState<Node[]>([]);
  const [originalEdges, setOriginalEdges] = useState<Edge[]>([]);
  const animationTimeoutRef = useRef<number | null>(null);
  const animationAbortRef = useRef<boolean>(false);

  // Debug: Log edges whenever they change
  useEffect(() => {
    console.log('Edges state changed:', edges.length, edges);
  }, [edges]);

  // Detect theme changes
  useEffect(() => {
    const detectTheme = () => {
      const isDark = document.documentElement.classList.contains('dark');
      setColorMode(isDark ? 'dark' : 'light');
    };

    // Initial detection
    detectTheme();

    // Watch for theme changes
    const observer = new MutationObserver(detectTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });

    return () => observer.disconnect();
  }, []);

  // Grid snapping utility - snaps to 20px grid
  const snapToGrid = (position: XYPosition): XYPosition => {
    const gridSize = 20;
    return {
      x: Math.round(position.x / gridSize) * gridSize,
      y: Math.round(position.y / gridSize) * gridSize,
    };
  };

  // Generate unique node ID
  const generateNodeId = (nodeType: string): string => {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000);
    return `${nodeType}-${timestamp}-${random}`;
  };

  // Handle drag over event
  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  // Handle drop event with intelligent grid snapping
  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const nodeType = event.dataTransfer.getData('application/reactflow');
      const nodeDataStr = event.dataTransfer.getData('application/json');
      
      if (!nodeType || !reactFlowInstance) {
        return;
      }

      // Prevent dropping a start node if one already exists
      if (nodeType === 'startNode') {
        const hasStartNode = nodes.some(node => node.type === 'startNode');
        if (hasStartNode) {
          console.warn('⚠️ Cannot add multiple start nodes. Only one start node is allowed per policy.');
          return;
        }
      }

      let nodeData: { nodeType: string; ruleData?: Rule } | null = null;
      try {
        nodeData = JSON.parse(nodeDataStr);
      } catch (e) {
        console.warn('Failed to parse node data:', e);
      }

      // Get the position relative to the React Flow canvas
      const position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      // Apply intelligent grid snapping
      const snappedPosition = snapToGrid(position);

      // Create new node based on type
      const newNodeId = generateNodeId(nodeType);
      let newNode: Node;

      switch (nodeType) {
        case 'startNode':
          newNode = {
            id: newNodeId,
            type: 'startNode',
            position: snappedPosition,
            data: { 
              label: 'Start',
            },
          };
          break;
        
        case 'endNode':
          newNode = {
            id: newNodeId,
            type: 'endNode',
            position: snappedPosition,
            data: { 
              label: 'End',
              result: 'pending',
              description: 'Define the outcome',
              policyId: policyId,
              nodeId: newNodeId
            },
          };
          break;
        
        case 'ruleNode':
          const ruleData = nodeData?.ruleData;
          newNode = {
            id: newNodeId,
            type: 'ruleNode',
            position: snappedPosition,
            data: { 
              label: ruleData?.name || 'New Rule',
              expression: ruleData?.expression || 'condition == value',
              category: 'Custom Rule',
              ruleId: ruleData?.id,
            },
          };
          break;
        
        default:
          console.warn('Unknown node type:', nodeType);
          return;
      }

      // Add the new node to the canvas
      setNodes((nds) => nds.concat(newNode));
      
      console.log('🎯 Node dropped! Sending to n8n...', { newNodeId, nodeType, policyId });
      
      // Create unique key for this drop event
      const dropKey = `${nodeType}_${snappedPosition.x}_${snappedPosition.y}_${Date.now()}`;
      
      // Check if we already sent this webhook call
      if (webhookCallsRef.current.has(dropKey)) {
        console.warn('⚠️ Duplicate webhook call prevented');
        return;
      }
      
      // Mark this call as sent
      webhookCallsRef.current.add(dropKey);
      
      // Clean up old entries after 5 seconds
      setTimeout(() => {
        webhookCallsRef.current.delete(dropKey);
      }, 5000);
      
      // Save node to database via db-proxy
      // Convert nodeType (startNode, ruleNode, endNode) to database format (start, rule, end)
      const dbNodeType = nodeType.replace('Node', '');
      
      const saveNodeData = {
        policy_id: policyId,
        node_id: newNodeId,
        node_type: dbNodeType,
        name: newNode.data.label,
        position_x: snappedPosition.x,
        position_y: snappedPosition.y,
      };

      console.log('💾 Saving node to database:', saveNodeData);

      fetch('http://localhost:3000/policies/' + policyId + '/nodes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(saveNodeData)
      })
        .then(async response => {
          if (response.ok) {
            console.log('✅ Node saved to database');
          } else {
            console.error('❌ Failed to save node:', response.status);
          }
        })
        .catch(error => {
          console.error('❌ Error saving node:', error);
        });
      
      // Call the callback if provided
      onNodeDrop?.(nodeType, snappedPosition, nodeData?.ruleData);
    },
    [reactFlowInstance, setNodes, onNodeDrop, policyId]
  );

  // Enhanced connection validation logic with detailed messages
  const validateConnection = useCallback(
    (connection: Connection): { isValid: boolean; message: string } => {
      const { source, target, sourceHandle } = connection;
      
      // Prevent self-connections
      if (source === target) {
        return { isValid: false, message: 'Cannot connect node to itself' };
      }
      
      // Get source and target nodes
      const sourceNode = nodes.find(node => node.id === source);
      const targetNode = nodes.find(node => node.id === target);
      
      if (!sourceNode || !targetNode) {
        return { isValid: false, message: 'Invalid node reference' };
      }
      
      // Validation rules based on node types
      
      // StartNode can only connect to RuleNode or EndNode
      if (sourceNode.type === 'startNode') {
        if (targetNode.type !== 'ruleNode' && targetNode.type !== 'endNode') {
          return { isValid: false, message: 'Start nodes can only connect to Rule or End nodes' };
        }
      }
      
      // RuleNode can connect to any node type
      if (sourceNode.type === 'ruleNode') {
        // Ensure we have a valid source handle for rule nodes
        if (!sourceHandle || !['pass', 'fail', 'not-sure'].includes(sourceHandle)) {
          return { isValid: false, message: 'Rule nodes must use Pass, Fail, or Not Sure handles' };
        }
      }
      
      // EndNode cannot be a source (no outgoing connections)
      if (sourceNode.type === 'endNode') {
        return { isValid: false, message: 'End nodes cannot have outgoing connections' };
      }
      
      // Check for duplicate connections
      const existingConnection = edges.find(edge => 
        edge.source === source && 
        edge.target === target && 
        edge.sourceHandle === sourceHandle
      );
      
      if (existingConnection) {
        return { isValid: false, message: 'Connection already exists' };
      }
      
      return { isValid: true, message: 'Valid connection' };
    },
    [nodes, edges]
  );

  // Connection validation wrapper for React Flow
  const isValidConnection = useCallback<IsValidConnection>(
    (connection) => {
      const connectionData: Connection = {
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle || null,
        targetHandle: connection.targetHandle || null
      };
      const result = validateConnection(connectionData);
      return result.isValid;
    },
    [validateConnection]
  );

  // Enhanced connection handler with validation and styling
  const onConnect = useCallback<OnConnect>(
    (params) => {
      // Validate connection before creating
      if (!isValidConnection(params)) {
        return;
      }
      
      // Add default styling and animation to new connections based on handle type
      let strokeColor = '#3b82f6'; // Default blue
      let strokeWidth = 2;
      let markerEnd = MarkerType.ArrowClosed;
      
      if (params.sourceHandle === 'pass') {
        strokeColor = '#10b981'; // Green for pass
      } else if (params.sourceHandle === 'fail') {
        strokeColor = '#ef4444'; // Red for fail
      } else if (params.sourceHandle === 'not-sure') {
        strokeColor = '#f59e0b'; // Amber for not sure
      }
      
      const connectionWithStyle = {
        ...params,
        id: `${params.source}-${params.target}-${params.sourceHandle || 'default'}`,
        animated: true,
        style: { 
          stroke: strokeColor, 
          strokeWidth,
        },
        markerEnd: {
          type: markerEnd,
          color: strokeColor,
        },
        deletable: true,
      };
      
      const newEdges = addEdge(connectionWithStyle as Edge, edges);
      setEdges(newEdges);
      onEdgesChange?.(newEdges);
    },
    [edges, setEdges, onEdgesChange, isValidConnection]
  );

  const handleNodesChange = useCallback(
    (changes: any) => {
      // Don't allow node changes during animation
      if (isAnimating) {
        return;
      }
      
      onNodesChangeInternal(changes);
      // Don't call onNodesChange here - the useEffect below will handle it
      // when the nodes state actually updates
    },
    [onNodesChangeInternal, isAnimating]
  );

  const handleEdgesChange = useCallback(
    (changes: any) => {
      onEdgesChangeInternal(changes);
      // Don't call onEdgesChange here - the useEffect below will handle it
      // when the edges state actually updates
    },
    [onEdgesChangeInternal]
  );

  const onNodeClick = useCallback((_event: React.MouseEvent, node: Node) => {
    setSelectedNode(node);
    
    // Highlight outgoing edges from the selected node
    setEdges((eds) => 
      eds.map((edge) => {
        if (edge.source === node.id) {
          // This is an outgoing edge from the selected node - highlight it
          return {
            ...edge,
            style: {
              ...edge.style,
              strokeWidth: 4, // Make it thicker
              opacity: 1,
            },
            animated: true,
          };
        } else {
          // Dim other edges
          return {
            ...edge,
            style: {
              ...edge.style,
              strokeWidth: 2,
              opacity: 0.3,
            },
            animated: false,
          };
        }
      })
    );
  }, [setEdges]);

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
    setSelectedEdge(null);
    
    // Reset all edges to normal state
    setEdges((eds) => 
      eds.map((edge) => ({
        ...edge,
        style: {
          ...edge.style,
          strokeWidth: 2,
          opacity: 1,
        },
        animated: true,
      }))
    );
  }, [setEdges]);

  // Connection start handler for visual feedback
  const onConnectStart = useCallback(() => {
    setIsConnecting(true);
    setConnectionStatus(null);
  }, []);

  // Connection end handler
  const onConnectEnd = useCallback(() => {
    setIsConnecting(false);
    setConnectionStatus(null);
  }, []);

  // Real-time connection validation during drag with detailed feedback
  const onConnectMove = useCallback((event: MouseEvent) => {
    if (!isConnecting || !reactFlowInstance) return;
    
    // Update tooltip position
    setTooltipPosition({ x: event.clientX, y: event.clientY });
    
    // Get the element under the mouse
    const elementBelow = document.elementFromPoint(event.clientX, event.clientY);
    const handleElement = elementBelow?.closest('[data-handleid]');
    
    if (handleElement) {
      const targetNodeId = handleElement.getAttribute('data-nodeid');
      const targetHandleId = handleElement.getAttribute('data-handleid');
      
      // Get the connection being dragged (this is a simplified approach)
      // In a real implementation, you'd track the source node/handle from onConnectStart
      const mockConnection = {
        source: 'temp-source', // This would be tracked from onConnectStart
        target: targetNodeId || '',
        sourceHandle: 'temp-handle', // This would be tracked from onConnectStart
        targetHandle: targetHandleId || null,
      };
      
      // Validate the potential connection with detailed message
      const validation = validateConnection(mockConnection);
      setConnectionStatus(validation.isValid ? 'valid' : 'invalid');
      setValidationMessage(validation.message);
    } else {
      setConnectionStatus(null);
      setValidationMessage('');
    }
  }, [isConnecting, reactFlowInstance, validateConnection]);

  // Add mouse move listener for connection validation
  useEffect(() => {
    if (isConnecting) {
      document.addEventListener('mousemove', onConnectMove);
      return () => document.removeEventListener('mousemove', onConnectMove);
    }
  }, [isConnecting, onConnectMove]);

  // Handle edge selection and deletion
  const onEdgeClick = useCallback((event: React.MouseEvent, edge: Edge) => {
    event.stopPropagation();
    setSelectedEdge(edge);
    setSelectedNode(null); // Clear node selection
    
    // Double-click to delete edge
    if (event.detail === 2) {
      const newEdges = edges.filter(e => e.id !== edge.id);
      setEdges(newEdges);
      onEdgesChange?.(newEdges);
      setSelectedEdge(null);
    }
  }, [edges, setEdges, onEdgesChange]);

  // Handle connection deletion
  const onDeleteConnection = useCallback((edgeId: string) => {
    const newEdges = edges.filter(e => e.id !== edgeId);
    setEdges(newEdges);
    onEdgesChange?.(newEdges);
    setSelectedEdge(null);
  }, [edges, setEdges, onEdgesChange]);

  // Handle keyboard shortcuts for deletion
  const onKeyDown = useCallback((event: KeyboardEvent) => {
    if (event.key === 'Delete' || event.key === 'Backspace') {
      // Delete selected edges
      const selectedEdges = edges.filter(edge => edge.selected);
      if (selectedEdges.length > 0) {
        const newEdges = edges.filter(edge => !edge.selected);
        setEdges(newEdges);
        onEdgesChange?.(newEdges);
      }
    }
  }, [edges, setEdges, onEdgesChange]);

  // Add keyboard event listener
  useEffect(() => {
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onKeyDown]);

  // Animation functions
  /**
   * Animates the policy canvas by showing nodes sequentially with smooth transitions
   * 1. Sorts nodes by ID (lowest first)
   * 2. Clears canvas and centers viewport
   * 3. For each node:
   *    - Smoothly pans to center the node position
   *    - Adds node with fade-in and scale animation
   *    - Adds subtle glow effect
   * 4. After all nodes: animates edges with fade-in
   * 5. Fits view to show complete policy
   */
  const startPolicyAnimation = useCallback(async () => {
    if (!reactFlowInstance || nodes.length === 0) return;
    
    setIsAnimating(true);
    animationAbortRef.current = false;
    
    // Store original nodes and edges in local variables (to avoid stale state)
    const savedNodes = nodes.map(node => ({ ...node }));
    const savedEdges = edges.map(edge => ({ ...edge }));
    
    console.log('Starting animation with:', savedNodes.length, 'nodes and', savedEdges.length, 'edges');
    
    // Also store in state for stop animation
    setOriginalNodes(savedNodes);
    setOriginalEdges(savedEdges);
    
    // Sort nodes by ID to get consistent order (lowest ID first)
    // Handle different ID formats: numeric, string with numbers, or fallback to creation order
    const sortedNodes = [...nodes].sort((a, b) => {
      // Extract numeric part from ID (e.g., "rule-1" -> 1, "start-2" -> 2)
      const extractNumber = (id: string) => {
        const match = id.match(/(\d+)/);
        return match ? parseInt(match[1]) : 0;
      };
      
      const aNum = extractNumber(a.id);
      const bNum = extractNumber(b.id);
      
      // If numbers are the same, sort by node type priority (start -> rule -> end)
      if (aNum === bNum) {
        const typePriority = { startNode: 0, start: 0, ruleNode: 1, rule: 1, endNode: 2, end: 2 };
        const aPriority = typePriority[a.type as keyof typeof typePriority] ?? 1;
        const bPriority = typePriority[b.type as keyof typeof typePriority] ?? 1;
        return aPriority - bPriority;
      }
      
      return aNum - bNum;
    });
    
    // Set animation progress
    setAnimationProgress({ current: 0, total: sortedNodes.length });
    
    // Clear canvas first
    setNodes([]);
    setEdges([]);
    
    // Set initial zoom and center
    reactFlowInstance.setViewport({ x: 0, y: 0, zoom: 1 });
    
    // Animate nodes one by one
    for (let i = 0; i < sortedNodes.length; i++) {
      // Check if animation was aborted
      if (animationAbortRef.current) {
        return;
      }
      
      const currentNode = sortedNodes[i];
      
      // Update progress
      setAnimationProgress({ current: i + 1, total: sortedNodes.length });
      
      // Calculate center position for the viewport
      const viewportWidth = reactFlowWrapper.current?.clientWidth || 800;
      const viewportHeight = reactFlowWrapper.current?.clientHeight || 600;
      
      // Center the node in the viewport (account for node size ~150px width, ~100px height)
      const nodeWidth = 150;
      const nodeHeight = 100;
      const centerX = (viewportWidth / 2) - currentNode.position.x - (nodeWidth / 2);
      const centerY = (viewportHeight / 2) - currentNode.position.y - (nodeHeight / 2);
      
      // Smooth transition to center the node
      await new Promise<void>((resolve) => {
        reactFlowInstance.setViewport(
          { x: centerX, y: centerY, zoom: 1 },
          { duration: 800 }
        );
        
        // Wait for viewport transition to complete
        setTimeout(resolve, 800);
      });
      
      // Add the node at its ORIGINAL position (no animation class to avoid positioning glitches)
      setNodes(prev => [...prev, currentNode]);
      
      // Short pause to let node render
      await new Promise(resolve => setTimeout(resolve, 400));
    }
    
    // First, fit view to show all nodes (without edges yet)
    console.log('Fitting view to show all nodes...');
    await new Promise<void>((resolve) => {
      reactFlowInstance.fitView({ duration: 1000, padding: 0.1 });
      setTimeout(resolve, 1000);
    });
    
    // After fit-view completes, restore ALL edges at once
    console.log('Now restoring edges after fit-view:', savedEdges.length, savedEdges);
    
    if (savedEdges.length > 0) {
      // Force a fresh array to trigger React re-render
      setEdges([]);
      await new Promise(resolve => setTimeout(resolve, 50));
      
      // Now set the actual edges
      setEdges(savedEdges.map(edge => ({ ...edge })));
      console.log('Edges set, waiting for render...');
      
      // Wait for edges to fully render
      await new Promise(resolve => setTimeout(resolve, 500));
      
      console.log('Edges should be visible now');
    } else {
      console.warn('No edges to restore!');
    }
    
    // Reset animation state
    setIsAnimating(false);
    setAnimationProgress({ current: 0, total: 0 });
  }, [reactFlowInstance, nodes, edges, setNodes, setEdges]);

  const stopAnimation = useCallback(() => {
    // Set abort flag to stop ongoing animation
    animationAbortRef.current = true;
    
    if (animationTimeoutRef.current) {
      window.clearTimeout(animationTimeoutRef.current);
    }
    
    // Restore original state without modifying styles
    setNodes([...originalNodes]);
    setEdges([...originalEdges]);
    
    // Small delay to ensure state is properly updated before enabling interactions
    setTimeout(() => {
      setIsAnimating(false);
      setAnimationProgress({ current: 0, total: 0 });
      
      // Fit view after state is reset
      if (reactFlowInstance) {
        reactFlowInstance.fitView({ duration: 500, padding: 0.1 });
      }
    }, 50);
  }, [originalNodes, originalEdges, setNodes, setEdges, reactFlowInstance]);

  // Cleanup animation on unmount
  useEffect(() => {
    return () => {
      if (animationTimeoutRef.current) {
        window.clearTimeout(animationTimeoutRef.current);
      }
    };
  }, []);

  // Add custom delete edge event listener
  useEffect(() => {
    const handleDeleteEdge = (event: CustomEvent) => {
      const { edgeId } = event.detail;
      onDeleteConnection(edgeId);
    };

    document.addEventListener('deleteEdge', handleDeleteEdge as EventListener);
    return () => document.removeEventListener('deleteEdge', handleDeleteEdge as EventListener);
  }, [onDeleteConnection]);

  // Notify parent component of canvas data changes
  useEffect(() => {
    onCanvasDataChange?.(nodes, edges);
  }, [nodes, edges, onCanvasDataChange]);

  // Auto-trigger animation when autoAnimate prop is true
  useEffect(() => {
    if (autoAnimate && reactFlowInstance && nodes.length > 0 && !isAnimating && isPreparingAnimation) {
      // Trigger animation immediately
      const timer = setTimeout(() => {
        setIsPreparingAnimation(false);
        startPolicyAnimation().then(() => {
          onAnimationComplete?.();
        });
      }, 50);
      
      return () => clearTimeout(timer);
    }
  }, [autoAnimate, reactFlowInstance, nodes.length, isAnimating, isPreparingAnimation, startPolicyAnimation, onAnimationComplete]);

  return (
    <div 
      className="h-full w-full relative" 
      ref={reactFlowWrapper}
      style={{ opacity: isPreparingAnimation ? 0 : 1, transition: 'opacity 0.1s' }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        onPaneClick={onPaneClick}
        onEdgeClick={onEdgeClick}
        onConnectStart={onConnectStart}
        onConnectEnd={onConnectEnd}
        onInit={setReactFlowInstance}
        onDrop={onDrop}
        onDragOver={onDragOver}
        isValidConnection={isValidConnection}
        connectionMode={ConnectionMode.Loose}
        connectionLineComponent={(props) => (
          <CustomConnectionLine {...props} connectionStatus={connectionStatus} />
        )}
        fitView
        attributionPosition="bottom-left"
        className={`bg-background transition-all duration-200 ${
          isConnecting ? 'cursor-crosshair' : ''
        } ${
          connectionStatus === 'invalid' ? 'ring-2 ring-red-400/50' : ''
        } ${
          connectionStatus === 'valid' ? 'ring-2 ring-green-400/50' : ''
        }`}
        colorMode={colorMode}
        snapToGrid={true}
        snapGrid={[20, 20]}
        deleteKeyCode={['Delete', 'Backspace']}
        multiSelectionKeyCode={['Meta', 'Ctrl']}
        nodesDraggable={!isAnimating}
        nodesConnectable={!isAnimating}
        elementsSelectable={!isAnimating}
      >
        {/* Infinite grid background */}
        <Background 
          variant={BackgroundVariant.Dots} 
          gap={20} 
          size={1}
          className="opacity-30"
        />
        
        {/* Zoom, pan, and fit view controls */}
        <Controls 
          className="bg-card border border-border rounded-lg shadow-lg"
          showZoom={true}
          showFitView={true}
          showInteractive={true}
        />
        
        {/* Mini map for navigation */}
        <MiniMap 
          className="bg-card border border-border rounded-lg shadow-lg"
          maskColor="rgba(0, 0, 0, 0.2)"
          nodeColor="hsl(var(--primary))"
          position="bottom-right"
        />

        {/* Connection Info Panel */}
        {selectedEdge && (
          <Panel position="top-right">
            <ConnectionInfoPanel
              selectedEdge={selectedEdge}
              nodes={nodes}
              onDeleteConnection={onDeleteConnection}
              onClose={() => setSelectedEdge(null)}
            />
          </Panel>
        )}
      </ReactFlow>

      {/* Connection Validation Tooltip */}
      <ConnectionValidationTooltip
        isVisible={isConnecting}
        status={connectionStatus}
        message={validationMessage}
        position={tooltipPosition}
      />
    </div>
  );
};