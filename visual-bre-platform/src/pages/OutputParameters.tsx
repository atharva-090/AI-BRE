import { useState } from 'react';
import { Plus, Pencil, Trash2, AlertCircle } from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import { useOutputParameters } from '../hooks/useOutputParameters';
import { Button } from '../components/ui/button';
import { useToast } from '../hooks/useToast';
import CreateOutputParameterDialog from '../components/output-parameters/CreateOutputParameterDialog';
import EditOutputParameterDialog from '../components/output-parameters/EditOutputParameterDialog';
import DeleteOutputParameterDialog from '../components/output-parameters/DeleteOutputParameterDialog';
import { OutputParameter } from '../services/outputParameterService';

export default function OutputParameters() {
  const { parameters, loading, error, refetch, deleteParameter, checkUsage } = useOutputParameters();
  const { toast } = useToast();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingParameter, setEditingParameter] = useState<OutputParameter | null>(null);
  const [deletingParameter, setDeletingParameter] = useState<OutputParameter | null>(null);

  const handleDelete = async (id: number) => {
    try {
      await deleteParameter(id);
      toast({
        title: 'Success',
        description: 'Output parameter deleted successfully',
      });
      setDeletingParameter(null);
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to delete output parameter',
        variant: 'destructive',
      });
    }
  };

  const getDataTypeBadgeColor = (dataType: string) => {
    const colors: Record<string, string> = {
      string: 'bg-blue-100 text-blue-800',
      number: 'bg-green-100 text-green-800',
      boolean: 'bg-purple-100 text-purple-800',
      object: 'bg-orange-100 text-orange-800',
      array: 'bg-pink-100 text-pink-800',
    };
    return colors[dataType] || 'bg-gray-100 text-gray-800';
  };

  return (
    <DashboardLayout>
      <div className="p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Output Parameters</h1>
            <p className="text-sm text-gray-600 mt-1">
              Manage global output parameters that can be used across policies
            </p>
          </div>
          <Button onClick={() => setCreateDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Create Parameter
          </Button>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-red-800">Error loading output parameters</h3>
              <p className="text-sm text-red-700 mt-1">{error}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={refetch}
                className="mt-2"
              >
                Try Again
              </Button>
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <p className="text-gray-600 mt-2">Loading output parameters...</p>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && parameters.length === 0 && (
          <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-200 mb-4">
              <Plus className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No output parameters yet</h3>
            <p className="text-gray-600 mb-4">
              Create your first output parameter to get started
            </p>
            <Button onClick={() => setCreateDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create Parameter
            </Button>
          </div>
        )}

        {/* Parameters Table */}
        {!loading && !error && parameters.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Data Type
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Description
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {parameters.map((param) => (
                  <tr key={param.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{param.name}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getDataTypeBadgeColor(param.data_type)}`}>
                        {param.data_type}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-600 max-w-md truncate">
                        {param.description || '-'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        param.is_active 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {param.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingParameter(param)}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeletingParameter(param)}
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Dialogs */}
        <CreateOutputParameterDialog
          open={createDialogOpen}
          onOpenChange={setCreateDialogOpen}
          onSuccess={refetch}
        />

        {editingParameter && (
          <EditOutputParameterDialog
            parameter={editingParameter}
            open={!!editingParameter}
            onOpenChange={(open) => !open && setEditingParameter(null)}
            onSuccess={refetch}
          />
        )}

        {deletingParameter && (
          <DeleteOutputParameterDialog
            parameter={deletingParameter}
            open={!!deletingParameter}
            onOpenChange={(open) => !open && setDeletingParameter(null)}
            onConfirm={() => handleDelete(deletingParameter.id)}
            checkUsage={checkUsage}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
