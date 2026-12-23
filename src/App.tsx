import { useCallback, useEffect, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { LoginScreen } from './components/LoginScreen';
import { SetupScreen } from './components/SetupScreen';
import { StudentHome } from './components/StudentHome';
import { ToastStack } from './components/Toast';
import { isApiConfigured } from './lib/api';
import { SESSION_STORAGE_KEY } from './lib/constants';
import { copyToClipboard, getShareUrl, parseHashRoute } from './lib/utils';
import type { AdminItem, Item, ToastKind, ToastMessage } from './types';

function readStoredStudentId(): string | null {
  try {
    const val = sessionStorage.getItem(SESSION_STORAGE_KEY);
    return val ? val : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [studentId, setStudentId] = useState<string | null>(() => readStoredStudentId());
  // Admin password and items are kept in memory only
  const [adminKey, setAdminKey] = useState<string | null>(null);
  const [adminItems, setAdminItems] = useState<AdminItem[]>([]);

  const [routeAdmin, setRouteAdmin] = useState<boolean>(() => parseHashRoute().kind === 'admin');
  const [sharedItemId, setSharedItemId] = useState<string | null>(() => {
    const parsed = parseHashRoute();
    return parsed.kind === 'item' ? parsed.itemId || null : null;
  });

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((kind: ToastKind, text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-2), { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Track online/offline status
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Listen to hash changes for #admin and #item-ID
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      if (parsed.kind === 'admin') {
        setRouteAdmin(true);
      } else if (parsed.kind === 'item' && parsed.itemId) {
        setRouteAdmin(false);
        setSharedItemId(parsed.itemId);
      } else {
        setRouteAdmin(false);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleStudentLogin = useCallback(
    (sid: string) => {
      try {
        sessionStorage.setItem(SESSION_STORAGE_KEY, sid);
      } catch {
        // Ignore storage restrictions
      }
      setAdminKey(null);
      setAdminItems([]);
      setRouteAdmin(false);
      setStudentId(sid);
    },
    [],
  );

  const handleAdminLogin = useCallback((key: string, items: AdminItem[]) => {
    setAdminKey(key);
    setAdminItems(items);
  }, []);

  const handleStudentLogout = useCallback(() => {
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
    setStudentId(null);
    setSharedItemId(null);
    if (window.location.hash.startsWith('#item-')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  const handleAdminLogout = useCallback(() => {
    setAdminKey(null);
    setAdminItems([]);
    setRouteAdmin(false);
    if (window.location.hash === '#admin' || window.location.hash.startsWith('#admin/')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  const handleClearSharedItem = useCallback(() => {
    setSharedItemId(null);
    if (window.location.hash.startsWith('#item-')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  const handleShareItem = useCallback(
    async (item: Item) => {
      const url = getShareUrl(item.id);
      const shareData = {
        title: `${item.type === 'found' ? 'Found' : 'Lost'}: ${item.title}`,
        text: `${item.type === 'found' ? 'Found' : 'Lost'} at ${item.location} — Campus Lost & Found`,
        url,
      };
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share(shareData);
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return;
        }
      }
      const ok = await copyToClipboard(url);
      if (ok) {
        pushToast('success', 'Share link copied.');
      } else {
        pushToast('error', 'Could not copy share link.');
      }
    },
    [pushToast],
  );

  if (!isApiConfigured) {
    return (
      <>
        <SetupScreen />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <>
      {adminKey ? (
        <AdminPanel
          adminKey={adminKey}
          initialItems={adminItems}
          isOnline={isOnline}
          onLogout={handleAdminLogout}
          onToast={pushToast}
        />
      ) : routeAdmin || !studentId ? (
        <LoginScreen
          initialAdminMode={routeAdmin}
          sharedItemId={sharedItemId}
          isOnline={isOnline}
          onStudentLogin={handleStudentLogin}
          onAdminLogin={handleAdminLogin}
        />
      ) : (
        <StudentHome
          studentId={studentId}
          isOnline={isOnline}
          sharedItemId={sharedItemId}
          onClearSharedItem={handleClearSharedItem}
          onShare={(item) => void handleShareItem(item)}
          onLogout={handleStudentLogout}
          onToast={pushToast}
        />
      )}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
