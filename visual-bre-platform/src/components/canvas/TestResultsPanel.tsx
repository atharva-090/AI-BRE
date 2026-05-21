import React from 'react';
import { X, CheckCircle, XCircle, AlertCircle, Clock, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';

interface ExecutionPathItem {
  node_name: string;
  result: 'pass' | 'fail' | 'not-sure';
  pass_expression: string;
  fail_expression?: string;
  evaluated: boolean;
  error?: string | null;
}

interface ExecutionResult {
  end_node_reached: string;
  end_node_name: string;
  result_type: string;
  execution_path: { [key: string]: ExecutionPathItem };
  outputs: { [key: string]: any };
  matched_config?: string;
}

interface PathReached {
  end_node_id: string;
  end_node_name: string;
  execution_path: { [key: string]: ExecutionPathItem };
  has_output_configs: boolean;
  output_configs_count: number;
}

interface DebugInfo {
  message: string;
  hint: string;
  paths_reached: PathReached[];
  total_end_nodes_reached: number;
}

interface TestResult {
  success: boolean;
  policy_id: string;
  policy_name?: string;
  execution_results?: ExecutionResult[]; // Changed to array
  total_paths?: number;
  execution_time_ms?: number;
  timestamp: string;
  error?: string;
  debug_info?: DebugInfo;
}

interface TestResultsPanelProps {
  result: TestResult;
  onClose: () => void;
}

export const TestResultsPanel: React.FC<TestResultsPanelProps> = ({ result, onClose }) => {
  const [selectedPathIndex, setSelectedPathIndex] = React.useState(0);

  // Helper functions (defined at the top so they're available everywhere)
  const getResultIcon = (resultType: string) => {
    if (resultType === 'pass') return <CheckCircle className="h-4 w-4 text-green-500" />;
    if (resultType === 'fail') return <XCircle className="h-4 w-4 text-red-500" />;
    return <AlertCircle className="h-4 w-4 text-yellow-500" />;
  };

  const getResultColor = (resultType: string) => {
    if (resultType === 'pass') return 'bg-green-50 border-green-200 text-green-800';
    if (resultType === 'fail') return 'bg-red-50 border-red-200 text-red-800';
    return 'bg-yellow-50 border-yellow-200 text-yellow-800';
  };

  const getResultBadgeColor = (resultType: string) => {
    if (resultType === 'pass') return 'bg-green-100 text-green-700';
    if (resultType === 'fail') return 'bg-red-100 text-red-700';
    return 'bg-yellow-100 text-yellow-700';
  };

  // Handle failed execution with debug info
  if (!result.success && result.debug_info) {
    return (
      <div className="absolute top-0 right-0 w-96 h-full bg-white border-l shadow-2xl z-50 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b bg-gradient-to-r from-red-50 to-orange-50">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-red-500" />
              Execution Failed
            </h3>
            <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-red-600 font-medium">{result.error}</p>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-4 space-y-4">
            {/* Error Message */}
            <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4">
              <p className="text-sm font-semibold text-red-900 mb-2">{result.debug_info.message}</p>
              <p className="text-xs text-red-700">{result.debug_info.hint}</p>
            </div>

            {/* Paths Reached */}
            <div className="space-y-2">
              <h4 className="font-semibold text-sm text-gray-700 flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Paths Explored ({result.debug_info.total_end_nodes_reached})
              </h4>
              <p className="text-xs text-gray-600 mb-3">
                These paths were executed but didn't match any output configurations:
              </p>

              {result.debug_info.paths_reached.map((path, index) => (
                <div key={index} className="bg-gray-50 rounded-lg p-3 border-2 border-gray-200">
                  {/* End Node Info */}
                  <div className="mb-3 pb-2 border-b">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-semibold text-gray-900">{path.end_node_name}</p>
                      <span className="text-xs text-gray-500">Path {index + 1}</span>
                    </div>
                    <p className="text-xs text-gray-600">End Node: {path.end_node_id}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded ${
                        path.has_output_configs 
                          ? 'bg-yellow-100 text-yellow-700' 
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {path.has_output_configs 
                          ? `${path.output_configs_count} config(s) available` 
                          : 'No output configs'}
                      </span>
                    </div>
                  </div>

                  {/* Execution Path */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-gray-700">Execution Path:</p>
                    {Object.entries(path.execution_path).map(([nodeId, pathItem]) => (
                      <div key={nodeId} className="bg-white rounded p-2 border">
                        <div className="flex items-start justify-between mb-1">
                          <p className="text-xs font-medium text-gray-900">{pathItem.node_name}</p>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getResultBadgeColor(pathItem.result)}`}>
                            {pathItem.result.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-600 font-mono bg-gray-50 px-1.5 py-1 rounded">
                          {pathItem.pass_expression}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Metadata */}
            <div className="text-xs text-gray-500 space-y-1 pt-2 border-t">
              <p>Policy ID: {result.policy_id}</p>
              <p>Timestamp: {new Date(result.timestamp).toLocaleString()}</p>
            </div>
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="p-4 border-t bg-gray-50">
          <Button onClick={onClose} className="w-full" variant="outline">
            Close Debug Info
          </Button>
        </div>
      </div>
    );
  }

  // Safety check for successful results
  if (!result || !result.execution_results || result.execution_results.length === 0) {
    return (
      <div className="absolute top-0 right-0 w-96 h-full bg-white border-l shadow-2xl z-50 flex items-center justify-center">
        <div className="text-center p-4">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <p className="text-sm text-gray-600">Invalid test result data</p>
          <Button onClick={onClose} className="mt-4">Close</Button>
        </div>
      </div>
    );
  }

  const currentResult = result.execution_results[selectedPathIndex];

  return (
    <div className="absolute top-0 right-0 w-96 h-full bg-white border-l shadow-2xl z-50 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-blue-500" />
            Test Results
          </h3>
          <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-xs text-gray-600">{result.policy_name}</p>
        <div className="mt-2 flex items-center gap-2 text-xs">
          <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded font-semibold">
            {result.total_paths} Path{result.total_paths !== 1 ? 's' : ''} Found
          </span>
          <Clock className="h-3 w-3 text-gray-500" />
          <span className="text-gray-600">{result.execution_time_ms}ms</span>
        </div>
      </div>

      {/* Path Selector (if multiple paths) */}
      {result.execution_results.length > 1 && (
        <div className="p-3 border-b bg-gray-50">
          <p className="text-xs font-semibold text-gray-700 mb-2">Select Execution Path:</p>
          <div className="flex gap-2 flex-wrap">
            {result.execution_results.map((execResult, index) => (
              <button
                key={index}
                onClick={() => setSelectedPathIndex(index)}
                className={`px-3 py-1.5 rounded text-xs font-medium transition-all ${
                  selectedPathIndex === index
                    ? 'bg-blue-500 text-white shadow-md'
                    : 'bg-white text-gray-700 border hover:bg-gray-100'
                }`}
              >
                Path {index + 1}
                {execResult.matched_config && (
                  <span className="ml-1 text-[10px] opacity-75">
                    ({execResult.matched_config})
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {/* Path Info Badge */}
          {result.execution_results.length > 1 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-blue-900 mb-1">
                Viewing Path {selectedPathIndex + 1} of {result.total_paths}
              </p>
              {currentResult.matched_config && (
                <p className="text-xs text-blue-700">
                  Config: {currentResult.matched_config}
                </p>
              )}
            </div>
          )}

          {/* Execution Summary */}
          <div className={`p-4 rounded-lg border-2 ${getResultColor(currentResult.result_type || 'not-sure')}`}>
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="h-5 w-5" />
              <span className="font-semibold">Final Result</span>
            </div>
            <p className="text-sm font-medium mb-1">{currentResult.end_node_name}</p>
            <p className="text-xs text-gray-600 capitalize">{currentResult.result_type}</p>
          </div>

          {/* Execution Path */}
          <div className="space-y-2">
            <h4 className="font-semibold text-sm text-gray-700 flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Execution Path
            </h4>
            {Object.entries(currentResult.execution_path).map(([nodeId, pathItem]) => (
              <div key={nodeId} className="bg-gray-50 rounded-lg p-3 border">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">{pathItem.node_name}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-xs font-semibold ${getResultBadgeColor(pathItem.result)}`}>
                    {pathItem.result.toUpperCase()}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-start gap-2">
                    {getResultIcon(pathItem.result)}
                    <div className="flex-1">
                      <p className="text-xs text-gray-600 font-mono bg-white px-2 py-1 rounded border">
                        {pathItem.pass_expression}
                      </p>
                    </div>
                  </div>
                  {pathItem.error && (
                    <p className="text-xs text-red-600 flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {pathItem.error}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Output Values */}
          {Object.keys(currentResult.outputs).length > 0 && (
            <div className="space-y-2">
              <h4 className="font-semibold text-sm text-gray-700 flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                Output Values
              </h4>
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg p-4 border-2 border-green-200">
                {Object.entries(currentResult.outputs).map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between py-2 border-b border-green-100 last:border-0">
                    <span className="text-sm font-medium text-gray-700">{key}</span>
                    <span className="text-sm font-semibold text-green-700 bg-white px-3 py-1 rounded border border-green-200">
                      {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Metadata */}
          <div className="text-xs text-gray-500 space-y-1 pt-2 border-t">
            <p>Policy ID: {result.policy_id}</p>
            <p>End Node: {currentResult.end_node_reached}</p>
            <p>Total Paths: {result.total_paths}</p>
            <p>Timestamp: {new Date(result.timestamp).toLocaleString()}</p>
          </div>
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="p-4 border-t bg-gray-50">
        <Button onClick={onClose} className="w-full">
          Close Results
        </Button>
      </div>
    </div>
  );
};
