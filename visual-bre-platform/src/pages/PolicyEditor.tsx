import React, { useCallback, useState } from 'react';
import { useParams, Navigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Save, Play, ArrowLeft, AlertCircle, Loader2, CheckCircle, XCircle, Settings } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PolicyCanvas, NodesPalette, PolicyEditorSkeleton } from '@/components/canvas';
import PolicyOutputParametersDialog from '@/components/canvas/PolicyOutputParametersDialog';
import { TestPolicyDialog } from '@/components/canvas/TestPolicyDialog';
import { TestResultsPanel } from '@/components/canvas/TestResultsPanel';
import { ReactFlowProvider } from '@xyflow/react';
import { usePolicy } from '@/hooks/usePolicies';
// Webhook configuration
const N8N_WEBHOOK_URL = 'http://localhost:5678/webhook/4ada441e-9d6e-4240-bf53-0748d270ba2f';
import type { Rule } from '@/types';
import type { XYPosition, Node, Edge } from '@xyflow/react';

export const PolicyEditor: React.FC = () => {
  const { policyId } = useParams<{ policyId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const policyIdNum = policyId ? parseInt(policyId) : undefined;
  const { data: policy, isLoading, error, isError } = usePolicy(policyIdNum || 0);

  // Canvas state management
  const [currentNodes, setCurrentNodes] = useState<Node[]>([]);
  const [currentEdges, setCurrentEdges] = useState<Edge[]>([]);

  // Auto-animate trigger ref
  const autoAnimateTriggeredRef = React.useRef(false);

  // Save state management
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [saveMessage, setSaveMessage] = useState<string>('');

  // Output parameters dialog state
  const [outputParamsDialogOpen, setOutputParamsDialogOpen] = useState(false);

  // Test policy dialog state
  const [testPolicyDialogOpen, setTestPolicyDialogOpen] = useState(false);

  // Test results state
  const [testResult, setTestResult] = useState<any>(null);
  const [showTestResults, setShowTestResults] = useState(false);

  // Handle node drag from palette
  const handleNodeDrag = useCallback((nodeType: string, ruleData?: Rule) => {
    console.log('Node drag started:', { nodeType, ruleData });
  }, []);

  // Handle node drop on canvas
  const handleNodeDrop = useCallback(async (nodeType: string, position: XYPosition, ruleData?: Rule) => {
    console.log('Node dropped on canvas:', { nodeType, position, ruleData });
    
    // Send node data to n8n webhook
    const nodeData = {
      policy_id: policyIdNum,
      node_type: nodeType,
      position_x: position.x,
      position_y: position.y,
      rule_data: ruleData,
      timestamp: new Date().toISOString()
    };

    try {
      const response = await fetch('http://localhost:5678/webhook-test/bd9b1ec5-aeb8-416f-85fd-b743d30ebdd3', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(nodeData)
      });

      if (response.ok) {
        console.log('✅ Node data sent to n8n webhook');
      } else {
        console.error('Failed to send node data to n8n:', response.status);
      }
    } catch (error) {
      console.error('Error sending node data to n8n:', error);
    }
  }, [policyIdNum]);

  // Handle canvas data changes
  const handleCanvasDataChange = useCallback((nodes: Node[], edges: Edge[]) => {
    console.log('=== CANVAS DATA CHANGE ===');
    console.log('Nodes:', nodes.length, 'Edges:', edges.length);
    console.log('All edges:', edges.map(e => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle,
      visible: e.hidden !== true
    })));
    console.log('=== END CANVAS DATA CHANGE ===');
    setCurrentNodes(nodes);
    setCurrentEdges(edges);
  }, []);

  // Handle canvas actions from chat (rule creation)
  const handleCanvasAction = useCallback((action: any) => {
    console.log('Canvas action received from chat:', action);

    if (action.type === 'add_node' && action.node) {
      const newNode: Node = {
        id: action.node.id,
        type: action.node.type,
        position: action.node.position,
        data: action.node.data,
      };

      setCurrentNodes(prev => {
        // Check if node already exists
        const exists = prev.some(node => node.id === newNode.id);
        if (exists) {
          console.warn('Node already exists:', newNode.id);
          return prev;
        }

        console.log('Adding new rule node to canvas:', newNode);
        return [...prev, newNode];
      });

      // Add animation or highlight effect for newly created rules
      if (action.animation?.highlight) {
        setTimeout(() => {
          // Try multiple selectors to find the node
          const selectors = [
            `[data-id="${action.node.id}"]`,
            `[data-testid="rf__node-${action.node.id}"]`,
            `.react-flow__node[data-id="${action.node.id}"]`
          ];

          let nodeElement = null;
          for (const selector of selectors) {
            nodeElement = document.querySelector(selector);
            if (nodeElement) break;
          }

          if (nodeElement) {
            // Add slide-in animation
            nodeElement.style.transform = 'translateY(20px) scale(0.9)';
            nodeElement.style.opacity = '0';
            nodeElement.style.transition = 'all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)';

            // Trigger animation
            requestAnimationFrame(() => {
              nodeElement.style.transform = 'translateY(0) scale(1)';
              nodeElement.style.opacity = '1';
            });

            // Add highlight effect
            if (action.animation.highlight) {
              setTimeout(() => {
                nodeElement.style.boxShadow = '0 0 20px rgba(59, 130, 246, 0.5)';
                setTimeout(() => {
                  nodeElement.style.boxShadow = '';
                  nodeElement.style.transition = '';
                }, action.animation.highlight_duration || 2000);
              }, 800);
            }
          }
        }, 100);
      }
    }
  }, []);

  // Update chat context when nodes change
  React.useEffect(() => {
    const chatContext = {
      existingNodes: currentNodes.map(node => ({
        id: node.id,
        position: node.position,
        type: node.type || 'unknown',
        data: node.data || {}
      })),
      onCanvasAction: handleCanvasAction,
      policyId: policyIdNum // Add the policy ID to the context
    };

    // Store globally so chat hook can access it
    (window as any).__chatContext = chatContext;

    // Also store policy context for EndNode to access
    (window as any).__policyContext = {
      policyId: policyIdNum
    };

    console.log('Updated chat context with policy ID:', policyIdNum);
  }, [currentNodes, handleCanvasAction, policyIdNum]);

  // Listen for test results
  React.useEffect(() => {
    const handleTestComplete = (event: any) => {
      const result = event.detail;
      setTestResult(result);
      setShowTestResults(true);

      // Highlight execution path on canvas
      highlightExecutionPath(result);
    };

    window.addEventListener('policyTestComplete', handleTestComplete);
    return () => window.removeEventListener('policyTestComplete', handleTestComplete);
  }, [currentEdges]);

  // Highlight execution path on canvas
  const highlightExecutionPath = (result: any) => {
    if (!result?.execution_result?.execution_path) return;

    const executionPath = result.execution_result.execution_path;

    // Update edges to highlight the execution path
    const updatedEdges = currentEdges.map(edge => {
      // Check if this edge is part of the execution path
      const sourceNodeId = edge.source;
      const sourceHandle = edge.sourceHandle;

      // Find if this node was in the execution path
      const pathItem = executionPath[sourceNodeId];

      if (pathItem && pathItem.result === sourceHandle) {
        // This edge was taken in the execution
        return {
          ...edge,
          animated: true,
          style: {
            ...edge.style,
            stroke: '#3b82f6', // Blue for executed path
            strokeWidth: 4,
          },
          label: '✓',
          labelStyle: {
            fill: '#3b82f6',
            fontWeight: 'bold',
          },
          labelBgStyle: {
            fill: '#dbeafe',
          },
        };
      }

      return edge;
    });

    setCurrentEdges(updatedEdges);
  };

  // Handle save button click
  const handleSave = useCallback(async () => {
    if (!policy) {
      setSaveStatus('error');
      setSaveMessage('No policy data available to save');
      return;
    }

    setIsSaving(true);
    setSaveStatus('idle');
    setSaveMessage('');

    try {
      // Prepare policy data for webhook
      // If current status is Draft, change it to Active when saving
      const statusToSave = policy.status === 'Draft' ? 'Active' : policy.status || 'Active';
      
      const webhookData = {
        policy: {
          id: policy.id,
          name: policy.name || 'Untitled Policy',
          description: policy.description || '',
          status: statusToSave,
          created_at: policy.created_at,
          updated_at: policy.updated_at
        },
        nodes: currentNodes.map(node => ({
          id: node.id,
          node_id: node.id,
          node_type: node.type || 'unknown',
          position_x: Math.round(node.position.x),
          position_y: Math.round(node.position.y),
          label: String(node.data?.label || node.type || 'Untitled Node'),
          rule_id: node.data?.ruleId || undefined,
          config: {
            expression: node.data?.expression,
            category: node.data?.category,
            result: node.data?.result,
            description: node.data?.description,
            ...node.data
          }
        })),
        edges: currentEdges.map(edge => ({
          id: edge.id,
          edge_id: edge.id,
          source_node_id: edge.source,
          target_node_id: edge.target,
          source_handle: edge.sourceHandle || undefined,
          target_handle: edge.targetHandle || undefined
        })),
        metadata: {
          total_nodes: currentNodes.length,
          total_edges: currentEdges.length,
          node_types: currentNodes.reduce((acc, node) => {
            const type = node.type || 'unknown';
            acc[type] = (acc[type] || 0) + 1;
            return acc;
          }, {} as Record<string, number>),
          timestamp: new Date().toISOString(),
          canvas_bounds: currentNodes.length > 0 ? {
            min_x: Math.min(...currentNodes.map(n => n.position.x)),
            max_x: Math.max(...currentNodes.map(n => n.position.x)),
            min_y: Math.min(...currentNodes.map(n => n.position.y)),
            max_y: Math.max(...currentNodes.map(n => n.position.y))
          } : { min_x: 0, max_x: 0, min_y: 0, max_y: 0 }
        }
      };

      console.log('=== SAVE DEBUG ===');
      console.log('Current nodes count:', currentNodes.length);
      console.log('Current edges count:', currentEdges.length);
      console.log('Current edges:', currentEdges);
      console.log('Prepared webhook data:', webhookData);
      console.log('=== END SAVE DEBUG ===');

      // Send to n8n webhook
      const response = await fetch(N8N_WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(webhookData)
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status} - ${response.statusText}`);
      }

      const responseData = await response.json();
      console.log('Webhook response:', responseData);

      setSaveStatus('success');
      setSaveMessage('Policy saved successfully!');
    } catch (error) {
      setSaveStatus('error');
      setSaveMessage(error instanceof Error ? error.message : 'Unknown error occurred');
      console.error('Error saving policy:', error);
    } finally {
      setIsSaving(false);

      // Clear status after 3 seconds
      setTimeout(() => {
        setSaveStatus('idle');
        setSaveMessage('');
      }, 3000);
    }
  }, [policy, currentNodes, currentEdges]);

  // Loading state - Requirements: 8.5 - Proper loading states for policy editor
  if (isLoading) {
    return <PolicyEditorSkeleton />;
  }

  // Error state - Requirements: 8.5 - Error handling for failed API requests
  if (isError) {
    return (
      <div className="h-full flex flex-col">
        <div className="border-b border-border p-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/policies">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Policies
              </Button>
            </Link>
            <div>
              <h1 className="text-xl font-semibold text-destructive">Error Loading Policy</h1>
              <p className="text-sm text-muted-foreground">
                Failed to load policy {policyId}
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-4 max-w-md">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto" />
            <div>
              <h2 className="text-lg font-semibold mb-2">Unable to Load Policy</h2>
              <p className="text-muted-foreground mb-4">
                {error instanceof Error ? error.message : 'An unexpected error occurred while loading the policy.'}
              </p>
              <div className="flex gap-2 justify-center">
                <Button
                  variant="outline"
                  onClick={() => window.location.reload()}
                >
                  Try Again
                </Button>
                <Link to="/policies">
                  <Button>
                    Back to Policies
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Policy not found state
  if (policyIdNum && !policy) {
    return <Navigate to="/policies" replace />;
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="border-b border-border p-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/policies">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Policies
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-semibold">
              {isLoading ? 'Loading...' : policy?.name || (policyId ? `Edit Policy ${policyId}` : 'New Policy')}
            </h1>
            <p className="text-sm text-muted-foreground">
              Visual policy editor
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setTestPolicyDialogOpen(true)}
            disabled={!policy}
          >
            <Play className="h-4 w-4 mr-2" />
            Test
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={isSaving || !policy}
            className={`transition-all duration-200 ${saveStatus === 'success' ? 'bg-green-600 hover:bg-green-700' :
                saveStatus === 'error' ? 'bg-red-600 hover:bg-red-700' : ''
              }`}
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : saveStatus === 'success' ? (
              <CheckCircle className="h-4 w-4 mr-2" />
            ) : saveStatus === 'error' ? (
              <XCircle className="h-4 w-4 mr-2" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            {isSaving ? 'Saving...' : saveStatus === 'success' ? 'Saved!' : saveStatus === 'error' ? 'Failed' : 'Save'}
          </Button>
        </div>
      </div>

      {/* Save Status Message */}
      {saveMessage && (
        <div className={`px-4 py-2 text-sm border-b ${saveStatus === 'success'
            ? 'bg-green-50 text-green-800 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800'
            : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800'
          }`}>
          <div className="flex items-center gap-2">
            {saveStatus === 'success' ? (
              <CheckCircle className="h-4 w-4" />
            ) : (
              <XCircle className="h-4 w-4" />
            )}
            {saveMessage}
          </div>
        </div>
      )}

      {/* Canvas Area with Sidebar */}
      <div className="flex-1 flex bg-muted/20 relative">
        {/* Main Canvas Area */}
        <div className="flex-1">
          <ReactFlowProvider>
            <PolicyCanvas
              policyId={policyIdNum}
              policy={policy}
              initialNodes={policy?.canvas_json?.nodes || []}
              initialEdges={policy?.canvas_json?.edges || []}
              onNodeDrop={handleNodeDrop}
              onCanvasDataChange={handleCanvasDataChange}
              autoAnimate={searchParams.get('animate') === 'true' && !autoAnimateTriggeredRef.current}
              onAnimationComplete={() => {
                autoAnimateTriggeredRef.current = true;
                // Remove animate param from URL after animation
                searchParams.delete('animate');
                setSearchParams(searchParams, { replace: true });
              }}
            />
          </ReactFlowProvider>
        </div>

        {/* Test Results Panel Overlay */}
        {showTestResults && testResult && (
          <TestResultsPanel
            result={testResult}
            onClose={() => {
              setShowTestResults(false);
              setTestResult(null);
              // Reset edge highlighting
              if (policy?.canvas_json?.edges) {
                setCurrentEdges(policy.canvas_json.edges);
              }
            }}
          />
        )}

        {/* Right Sidebar - Nodes Palette */}
        <div className="w-80 border-l border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="h-full p-4 flex flex-col gap-4">
            <NodesPalette 
              onNodeDrag={handleNodeDrag} 
              hasStartNode={currentNodes.some(node => node.type === 'startNode')}
            />

            {/* Policy Output Parameters Button */}
            <div className="border-t border-border pt-4">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setOutputParamsDialogOpen(true)}
              >
                <Settings className="w-4 h-4 mr-2" />
                Policy Output Parameters
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Output Parameters Dialog */}
      {policy && (
        <PolicyOutputParametersDialog
          open={outputParamsDialogOpen}
          onOpenChange={setOutputParamsDialogOpen}
          policyId={policy.id}
          currentNodes={currentNodes}
        />
      )}

      {/* Test Policy Dialog */}
      {policy && (
        <TestPolicyDialog
          isOpen={testPolicyDialogOpen}
          onClose={() => setTestPolicyDialogOpen(false)}
          policyId={policy.id}
          policyName={policy.name || 'Untitled Policy'}
        />
      )}
    </div>
  );
};