// Simple toast hook
export interface ToastOptions {
  title: string;
  description?: string;
  variant?: 'default' | 'destructive';
}

export function useToast() {
  const toast = (options: ToastOptions) => {
    // Simple console log for now - can be replaced with actual toast library
    console.log(`[Toast ${options.variant || 'default'}]`, options.title, options.description);
    
    // You can integrate with a toast library like sonner or react-hot-toast here
    alert(`${options.title}${options.description ? '\n' + options.description : ''}`);
  };

  return { toast };
}
