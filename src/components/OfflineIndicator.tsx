import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-sm items-center justify-center gap-2 rounded-2xl border border-amber-300/35 bg-amber-950/90 px-4 py-2.5 text-xs font-medium text-amber-100 shadow-2xl backdrop-blur-xl md:bottom-5 md:right-auto"
      role="status"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Mode Offline · Menampilkan data tersimpan</span>
    </div>
  );
}
