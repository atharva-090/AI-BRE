/**
 * Utility functions for sending policy data to n8n webhook
 */

import type { PolicyDetail } from '@/types';
import type { Node, Edge } from '@xyflow/react';

export interface PolicyWebhookData {
  policy: {
    id?: number;
    name: string;
    description: string;
    status: string;
    created_at?: string;
    updated_at?: string;
  };
  nodes: Array<{
    id: string;
    node_id: string;
    node_type: string;
    position_x: number;
    position_y: number;
    label: string;
    rule_id?: number;
    config: Record<string, any>;
  }>;
  edges: Array<{
    id: string;
    edge_id: string;
    source_node_id: string;
    target_node_id: string;
    source_handle?: string;
    target_handle?: string;
  }>;
  metadata: {
    total_nodes: number;
    total_edges: number;
    node_types: Record<string, number>;
    timestamp: string;
    canvas_bounds?: {
      min_x: number;
      max_x: number;
      min_y: number;
      max_y: number;
    };
  };
}

/**
 * Convert React Flow nodes to database format for webhook
 */
export function convertNodesToWebhookFormat(nodes: Node[]): PolicyWebhookData['nodes'] {
  return nodes.map(node => ({
    id: node.id,
    node_id: node.id,
    node_type: node.type || 'unknown',
    position_x: Math.round(node.position.x),
    position_y: Math.round(node.position.y),
    label: String(node.data?.label || node.type || 'Untitled Node'),
    rule_id: typeof node.data?.ruleId === 'number' ? node.data.ruleId : undefined,
    config: {
      expression: node.data?.expression,
      category: node.data?.category,
      result: node.data?.result,
      description: node.data?.description,
      ...node.data
    }
  }));
}
/*
*
 * Convert React Flow edges to database format for webhook
 */
export function convertEdgesToWebhookFormat(edges: Edge[]): PolicyWebhookData['edges'] {
  return edges.map(edge => ({
    id: edge.id,
    edge_id: edge.id,
    source_node_id: edge.source,
    target_node_id: edge.target,
    source_handle: edge.sourceHandle || undefined,
    target_handle: edge.targetHandle || undefined
  }));
}

/**
 * Calculate canvas bounds from nodes
 */
export function calculateCanvasBounds(nodes: Node[]) {
  if (nodes.length === 0) {
    return {
      min_x: 0,
      max_x: 0,
      min_y: 0,
      max_y: 0
    };
  }

  const positions = nodes.map(node => ({
    x: node.position.x,
    y: node.position.y
  }));

  return {
    min_x: Math.min(...positions.map(p => p.x)),
    max_x: Math.max(...positions.map(p => p.x)),
    min_y: Math.min(...positions.map(p => p.y)),
    max_y: Math.max(...positions.map(p => p.y))
  };
}

/**
 * Count node types for metadata
 */
export function countNodeTypes(nodes: Node[]): Record<string, number> {
  const counts: Record<string, number> = {};
  
  nodes.forEach(node => {
    const type = node.type || 'unknown';
    counts[type] = (counts[type] || 0) + 1;
  });

  return counts;
}/**
 * P
repare complete policy data for webhook
 */
export function preparePolicyWebhookData(
  policy: PolicyDetail | null,
  nodes: Node[],
  edges: Edge[]
): PolicyWebhookData {
  const nodeTypes = countNodeTypes(nodes);
  const canvasBounds = calculateCanvasBounds(nodes);

  return {
    policy: {
      id: policy?.id,
      name: policy?.name || 'Untitled Policy',
      description: policy?.description || '',
      status: policy?.status || 'Draft',
      created_at: policy?.created_at,
      updated_at: policy?.updated_at
    },
    nodes: convertNodesToWebhookFormat(nodes),
    edges: convertEdgesToWebhookFormat(edges),
    metadata: {
      total_nodes: nodes.length,
      total_edges: edges.length,
      node_types: nodeTypes,
      timestamp: new Date().toISOString(),
      canvas_bounds: canvasBounds
    }
  };
}/**
 * 
Send policy data to n8n webhook
 */
export async function sendPolicyToWebhook(
  webhookUrl: string,
  policyData: PolicyWebhookData
): Promise<{ success: boolean; message: string; response?: any }> {
  try {
    console.log('Sending policy data to webhook:', {
      url: webhookUrl,
      dataPreview: {
        policyId: policyData.policy.id,
        policyName: policyData.policy.name,
        nodeCount: policyData.metadata.total_nodes,
        edgeCount: policyData.metadata.total_edges
      }
    });

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(policyData)
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status} - ${response.statusText}`);
    }

    const responseData = await response.json();

    console.log('Webhook response:', responseData);

    return {
      success: true,
      message: 'Policy data sent successfully to webhook',
      response: responseData
    };

  } catch (error) {
    console.error('Error sending policy data to webhook:', error);
    
    const errorMessage = error instanceof Error 
      ? error.message 
      : 'Unknown error occurred while sending data to webhook';

    return {
      success: false,
      message: errorMessage,
      response: null
    };
  }
}

/**
 * Default n8n webhook configuration
 */
export const N8N_WEBHOOK_CONFIG = {
  url: 'http://localhost:5678/webhook-test/f5d72910-d39c-4801-94c7-6de27eb4ff87',
  method: 'POST',
  path: 'f5d72910-d39c-4801-94c7-6de27eb4ff87'
} as const;