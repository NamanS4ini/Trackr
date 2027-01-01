import { toast } from 'sonner';
import { captureDeletion } from '@/lib/undo';

export function withUndo(message: string, remove: () => void, restored?: () => void) {
  const undo = captureDeletion(remove);
  toast(message, {
    duration: 12000,
    action: {
      label: 'Undo',
      onClick: () => {
        try {
          if (!undo()) {
            toast.error('This item changed since deletion. Its newer changes were kept.');
            return;
          }
          restored?.();
          window.dispatchEvent(new Event('trackr-sync'));
          toast.success('Restored');
        } catch {
          toast.error('Could not restore. Check your browser storage space.');
        }
      },
    },
  });
}
