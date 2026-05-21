import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Copy, Check, Eye, EyeOff } from 'lucide-react';

interface PolicyDocs {
  id: number;
  policy_id: number;
  policy_name: string;
  url: string;
  api_endpoint: string;
  request_format: any;
  response_format: any;
  deployed_version: string;
  deployed_at: string;
}

interface PolicyDocsDialogProps {
  docs: PolicyDocs;
  onClose: () => void;
}

export const PolicyDocsDialog: React.FC<PolicyDocsDialogProps> = ({
  docs,
  onClose,
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const maskApiKey = (key: string) => {
    if (!key) return '••••••••••••••••';
    // Always show exactly 16 dots regardless of key length
    return '••••••••••••••••';
  };

  const formatJson = (json: any) => {
    if (!json) return '{}';
    return JSON.stringify(json, null, 2);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">
            {docs.policy_name} - API Documentation
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Version {docs.deployed_version} • Deployed {new Date(docs.deployed_at).toLocaleDateString()}
          </p>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Base URL */}
          <div>
            <label className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Base URL
            </label>
            <div className="mt-2 flex items-center gap-2 bg-muted p-3 rounded-lg border">
              <code className="flex-1 text-sm font-mono">{docs.url || 'Not configured'}</code>
              {docs.url && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(docs.url, 'url')}
                  className="h-8 w-8 p-0"
                >
                  {copiedField === 'url' ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* API Key (using api_endpoint as key) */}
          <div>
            <label className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              API Key
            </label>
            <div className="mt-2 flex items-center gap-2 bg-muted p-3 rounded-lg border">
              <code className="flex-1 text-sm font-mono">
                {showApiKey ? (docs.api_endpoint || 'Not configured') : maskApiKey(docs.api_endpoint)}
              </code>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="h-8 w-8 p-0"
                >
                  {showApiKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
                {docs.api_endpoint && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(docs.api_endpoint, 'apikey')}
                    className="h-8 w-8 p-0"
                  >
                    {copiedField === 'apikey' ? (
                      <Check className="h-4 w-4 text-green-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Request Format */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Request Format
              </label>
              {docs.request_format && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(formatJson(docs.request_format), 'request')}
                  className="h-8"
                >
                  {copiedField === 'request' ? (
                    <>
                      <Check className="h-4 w-4 mr-1 text-green-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 mr-1" />
                      Copy
                    </>
                  )}
                </Button>
              )}
            </div>
            <div className="bg-slate-950 p-4 rounded-lg border overflow-x-auto">
              <pre className="text-sm text-slate-50 font-mono">
                {formatJson(docs.request_format)}
              </pre>
            </div>
          </div>

          {/* Response Format */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Response Format
              </label>
              {docs.response_format && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(formatJson(docs.response_format), 'response')}
                  className="h-8"
                >
                  {copiedField === 'response' ? (
                    <>
                      <Check className="h-4 w-4 mr-1 text-green-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 mr-1" />
                      Copy
                    </>
                  )}
                </Button>
              )}
            </div>
            <div className="bg-slate-950 p-4 rounded-lg border overflow-x-auto">
              <pre className="text-sm text-slate-50 font-mono">
                {formatJson(docs.response_format)}
              </pre>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <Button onClick={onClose}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
