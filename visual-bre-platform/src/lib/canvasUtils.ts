/**
 * Utility functions for canvas data reconstruction and validation
 * Requirements: 5.3 - Canvas reconstruction from stored canvas_json data
 */

import type { CanvasNode, CanvasEdge, PolicyDetail } from '@/types';
import type { Node, Edge } from '@xyflow/react';

/**
 * Validates and sanitizes canvas node data
 */
export function validateCanvasNode(node: any): CanvasNode | null {
  if (!node || typeof node !== 'object') return null;
  
  // Required fields
  if (!node.id || typeof node.id !== 'string') return null;
  if (!node.type || !['startNode', 'ruleNode', 'endNode'].includes(node.type)) return null;
  if (!node.position || typeof node.position.x !== 'number' || typeof node.position.y !== 'number') return null;
  
  return {
    id: node.id,
    type: node.type as 'startNode' | 'ruleNode' | 'endNode',
    position: {
      x: node.position.x,
      y: node.position.y
    },
    data: node.data || {}
  };
}

/**
 * Validates and sanitizes canvas edge data
 */
export function validateCanvasEdge(edge: any): CanvasEdge | null {
  if (!edge || typeof edge !== 'object') return null;
  
  // Required fields
  if (!edge.id || typeof edge.id !== 'string') return null;
  if (!edge.source || typeof edge.source !== 'string') return null;
  if (!edge.target || typeof edge.target !== 'string') return null;
  
  return {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    sourceHandle: edge.sourceHandle,
    targetHandle: edge.targetHandle,
    animated: edge.animated,
    style: edge.style,
    label: edge.label,
    labelStyle: edge.labelStyle,
    markerEnd: edge.markerEnd,
    deletable: edge.deletable
  };
}

/**
 * Reconstructs and validates canvas data from policy
 * Requirements: 5.3 - Reconstruct canvas from fetched JSON data
 */
export function reconstructCanvasFromPolicy(policy: PolicyDetail | null): {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  isValid: boolean;
  errors: string[];
} {
  const result = {
    nodes: [] as CanvasNode[],
    edges: [] as CanvasEdge[],
    isValid: true,
    errors: [] as string[]
  };

  if (!policy) {
    result.errors.push('No policy data provided');
    result.isValid = false;
    return result;
  }

  if (!policy.canvas_json) {
    // Empty canvas is valid for new policies
    return result;
  }

  // Validate and reconstruct nodes
  if (policy.canvas_json.nodes) {
    if (!Array.isArray(policy.canvas_json.nodes)) {
      result.errors.push('Canvas nodes data is not an array');
      result.isValid = false;
    } else {
      policy.canvas_json.nodes.forEach((node, index) => {
        const validatedNode = validateCanvasNode(node);
        if (validatedNode) {
          result.nodes.push(validatedNode);
        } else {
          result.errors.push(`Invalid node data at index ${index}`);
          result.isValid = false;
        }
      });
    }
  }

  // Validate and reconstruct edges
  if (policy.canvas_json.edges) {
    if (!Array.isArray(policy.canvas_json.edges)) {
      result.errors.push('Canvas edges data is not an array');
      result.isValid = false;
    } else {
      console.log('=== EDGE VALIDATION ===');
      console.log('Total edges to validate:', policy.canvas_json.edges.length);
      console.log('Available node IDs:', result.nodes.map(n => n.id));
      
      policy.canvas_json.edges.forEach((edge, index) => {
        console.log(`Validating edge ${index}:`, {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          sourceHandle: edge.sourceHandle
        });
        
        const validatedEdge = validateCanvasEdge(edge);
        if (validatedEdge) {
          // Verify that source and target nodes exist
          const sourceExists = result.nodes.some(node => node.id === validatedEdge.source);
          const targetExists = result.nodes.some(node => node.id === validatedEdge.target);
          
          console.log(`  Source exists: ${sourceExists}, Target exists: ${targetExists}`);
          
          if (sourceExists && targetExists) {
            result.edges.push(validatedEdge);
            console.log(`  ✓ Edge added`);
          } else {
            const errorMsg = `Edge at index ${index} (${validatedEdge.id}) references non-existent nodes - source: ${validatedEdge.source} (${sourceExists}), target: ${validatedEdge.target} (${targetExists})`;
            result.errors.push(errorMsg);
            console.warn(`  ✗ ${errorMsg}`);
            // Don't mark as invalid - just skip the edge
            // result.isValid = false;
          }
        } else {
          result.errors.push(`Invalid edge data at index ${index}`);
          console.warn(`  ✗ Invalid edge data`);
          result.isValid = false;
        }
      });
      
      console.log('=== END EDGE VALIDATION ===');
    }
  }

  return result;
}

/**
 * Converts canvas data to React Flow format
 */
export function convertToReactFlowFormat(
  canvasData: { nodes: CanvasNode[]; edges: CanvasEdge[] },
  policyId?: number
): {
  nodes: Node[];
  edges: Edge[];
} {
  // Helper function to get color based on source handle
  const getEdgeColor = (sourceHandle?: string): string => {
    if (sourceHandle === 'pass') return '#10b981'; // Green
    if (sourceHandle === 'fail') return '#ef4444'; // Red
    if (sourceHandle === 'not-sure') return '#f59e0b'; // Orange/Amber
    return '#6b7280'; // Default gray
  };

  return {
    nodes: canvasData.nodes.map(node => ({
      ...node,
      data: {
        ...node.data,
        // Add policyId and nodeId to end nodes for output configuration
        ...(node.type === 'endNode' && policyId ? { policyId, nodeId: node.id } : {})
      }
    })) as Node[],
    edges: canvasData.edges.map(edge => ({
      ...edge,
      animated: edge.animated ?? true,
      style: {
        ...edge.style,
        stroke: getEdgeColor(edge.sourceHandle),
        strokeWidth: 2
      }
    })) as Edge[]
  };
}

/**
 * Converts React Flow data back to canvas format for storage
 */
export function convertFromReactFlowFormat(reactFlowData: { nodes: Node[]; edges: Edge[] }): {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
} {
  return {
    nodes: reactFlowData.nodes.map(node => ({
      id: node.id,
      type: node.type as 'startNode' | 'ruleNode' | 'endNode',
      position: node.position,
      data: node.data || {}
    })),
    edges: reactFlowData.edges.map(edge => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle || undefined,
      targetHandle: edge.targetHandle || undefined,
      animated: edge.animated,
      style: edge.style,
      label: edge.label,
      labelStyle: edge.labelStyle,
      markerEnd: edge.markerEnd,
      deletable: edge.deletable
    }))
  };
}

/**
 * Creates an empty canvas structure
 */
export function createEmptyCanvas(): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  return {
    nodes: [],
    edges: []
  };
}

/**
 * Checks if canvas has any content
 */
export function isCanvasEmpty(canvasData: { nodes: CanvasNode[]; edges: CanvasEdge[] }): boolean {
  return canvasData.nodes.length === 0 && canvasData.edges.length === 0;
}