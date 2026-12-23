import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-[80] flex flex-col gap-2 pointer-events-none"
      role="region"
      aria-label="Notifications"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const styles =
          toast.kind === 'success'
            ? 'bg-success text-white'
            : toast.kind === 'error'
              ? 'bg-danger text-white'
              : 'bg-steel-ink text-white';

        const Icon =
          toast.kind === 'success'
            ? CheckCircle2
            : toast.kind === 'error'
              ? AlertCircle
              : Info;

        return (
          <div
            key={toast.id}
            role={toast.kind === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto animate-slide-up flex items-center gap-3 rounded-2xl px-4 py-3 shadow-(--shadow-sheet) ${styles}`}
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="text-sm font-medium leading-snug flex-1 break-words">{toast.text}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="min-h-[36px] min-w-[36px] -mr-1.5 rounded-xl flex items-center justify-center hover:bg-white/15 transition-colors shrink-0 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
