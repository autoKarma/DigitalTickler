import { useAppStore } from '@state/index';
import { ToastRegion } from '@ui/Toast/Toast';

/** Shows the store's toast (e.g. "Filed …" with Edit, or "Deleted …" with Undo) on any screen. */
export function StoreToast() {
  const toast = useAppStore((s) => s.toast);
  const dismiss = useAppStore((s) => s.dismissToast);
  return (
    <ToastRegion
      toast={
        toast && {
          id: toast.id,
          message: toast.message,
          actionLabel: toast.actionLabel,
          onAction: toast.onAction,
          secondary: toast.secondary,
          onDismiss: () => {
            dismiss(toast.id);
          },
        }
      }
    />
  );
}
