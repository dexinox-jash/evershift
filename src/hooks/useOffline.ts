'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// ============================================================================
// Type Definitions
// ============================================================================

type QueuedAction = {
  id: string;
  type: string;
  payload: any;
  timestamp: number;
  retryCount: number;
};

type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

// Background Sync API extension
interface ServiceWorkerRegistrationWithSync extends ServiceWorkerRegistration {
  sync: {
    register(tag: string): Promise<void>;
  };
}

interface UseOfflineReturn {
  // Connection Status
  isOnline: boolean;
  isOffline: boolean;
  
  // Queue Status
  pendingActions: QueuedAction[];
  pendingCount: number;
  hasPendingActions: boolean;
  
  // Sync Status
  syncStatus: SyncStatus;
  lastSyncTime: Date | null;
  lastSyncError: string | null;
  
  // Actions
  queueAction: (type: string, payload: any) => string;
  removeAction: (id: string) => void;
  clearQueue: () => void;
  syncNow: () => Promise<boolean>;
  
  // Data Caching
  cacheData: <T>(key: string, data: T) => Promise<void>;
  getCachedData: <T>(key: string) => Promise<T | null>;
  clearCache: () => Promise<void>;
}

interface UseOfflineOptions {
  autoSync?: boolean;
  maxRetries?: number;
  syncInterval?: number;
  onSyncComplete?: (results: SyncResult[]) => void;
  onSyncError?: (error: Error) => void;
}

interface SyncResult {
  actionId: string;
  success: boolean;
  error?: string;
}

// ============================================================================
// Constants
// ============================================================================

const DB_NAME = 'shiftgenie-offline';
const DB_VERSION = 1;
const STORE_ACTIONS = 'pendingActions';
const STORE_CACHE = 'dataCache';
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_SYNC_INTERVAL = 30000; // 30 seconds

// ============================================================================
// Custom Hook: useOffline
// ============================================================================

/**
 * useOffline Hook
 * 
 * Manages offline functionality for ShiftGenie:
 * - Queue actions when offline
 * - Sync when back online
 * - Cache data for offline viewing
 * - Track sync status
 * 
 * @example
 * ```tsx
 * const { 
 *   isOnline, 
 *   queueAction, 
 *   syncNow, 
 *   pendingCount 
 * } = useOffline({
 *   autoSync: true,
 *   onSyncComplete: (results) => console.log('Synced:', results)
 * });
 * 
 * // Queue an action when offline
 * const handleSwapRequest = () => {
 *   if (!isOnline) {
 *     queueAction('CREATE_SWAP', { shiftId: '123', reason: 'Emergency' });
 *   }
 * };
 * ```
 */
export function useOffline(options: UseOfflineOptions = {}): UseOfflineReturn {
  const {
    autoSync = true,
    maxRetries = DEFAULT_MAX_RETRIES,
    syncInterval = DEFAULT_SYNC_INTERVAL,
    onSyncComplete,
    onSyncError,
  } = options;

  // Connection state
  const [isOnline, setIsOnline] = useState(true);
  
  // Queue state
  const [pendingActions, setPendingActions] = useState<QueuedAction[]>([]);
  
  // Sync state
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  
  // Refs
  const dbRef = useRef<IDBDatabase | null>(null);
  const syncIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // ============================================================================
  // Derived State
  // ============================================================================

  const isOffline = !isOnline;
  const pendingCount = pendingActions.length;
  const hasPendingActions = pendingCount > 0;

  // ============================================================================
  // IndexedDB Initialization
  // ============================================================================

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const initDB = async () => {
      try {
        const db = await openDatabase();
        dbRef.current = db;
        
        // Load pending actions from IndexedDB
        const actions = await getAllActions(db);
        setPendingActions(actions);
      } catch (error) {
        console.error('[useOffline] Failed to initialize IndexedDB:', error);
      }
    };

    initDB();

    return () => {
      if (dbRef.current) {
        dbRef.current.close();
      }
    };
  }, []);

  // ============================================================================
  // Online/Offline Detection
  // ============================================================================

  useEffect(() => {
    if (typeof window === 'undefined') return;

    setIsOnline(navigator.onLine);

    const handleOnline = () => {
      setIsOnline(true);
      // Trigger sync when back online
      if (autoSync && hasPendingActions) {
        syncNow();
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [autoSync, hasPendingActions]);

  // ============================================================================
  // Auto Sync Interval
  // ============================================================================

  useEffect(() => {
    if (!autoSync || !isOnline || !hasPendingActions) {
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
      return;
    }

    syncIntervalRef.current = setInterval(() => {
      syncNow();
    }, syncInterval);

    return () => {
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
      }
    };
  }, [autoSync, isOnline, hasPendingActions, syncInterval]);

  // ============================================================================
  // Queue Actions
  // ============================================================================

  const queueAction = useCallback((type: string, payload: any): string => {
    const action: QueuedAction = {
      id: generateId(),
      type,
      payload,
      timestamp: Date.now(),
      retryCount: 0,
    };

    // Add to state
    setPendingActions(prev => [...prev, action]);

    // Save to IndexedDB
    if (dbRef.current) {
      saveAction(dbRef.current, action).catch(error => {
        console.error('[useOffline] Failed to save action:', error);
      });
    }

    // Register for background sync if available
    if ('serviceWorker' in navigator && 'sync' in ServiceWorkerRegistration.prototype) {
      navigator.serviceWorker.ready.then(registration => {
        (registration as ServiceWorkerRegistrationWithSync).sync.register('sync-swap-offers').catch(console.error);
      });
    }

    return action.id;
  }, []);

  // ============================================================================
  // Remove Action
  // ============================================================================

  const removeAction = useCallback((id: string) => {
    setPendingActions(prev => prev.filter(action => action.id !== id));

    if (dbRef.current) {
      deleteAction(dbRef.current, id).catch(error => {
        console.error('[useOffline] Failed to delete action:', error);
      });
    }
  }, []);

  // ============================================================================
  // Clear Queue
  // ============================================================================

  const clearQueue = useCallback(() => {
    setPendingActions([]);

    if (dbRef.current) {
      clearAllActions(dbRef.current).catch(error => {
        console.error('[useOffline] Failed to clear actions:', error);
      });
    }
  }, []);

  // ============================================================================
  // Sync Now
  // ============================================================================

  const syncNow = useCallback(async (): Promise<boolean> => {
    if (!isOnline || pendingActions.length === 0) {
      return true;
    }

    setSyncStatus('syncing');
    setLastSyncError(null);

    const results: SyncResult[] = [];
    const actionsToSync = [...pendingActions];

    for (const action of actionsToSync) {
      try {
        const success = await syncAction(action);
        
        if (success) {
          // Remove successfully synced action
          removeAction(action.id);
          results.push({ actionId: action.id, success: true });
        } else if (action.retryCount >= maxRetries) {
          // Max retries reached, remove action
          removeAction(action.id);
          results.push({ 
            actionId: action.id, 
            success: false, 
            error: 'Max retries exceeded' 
          });
        } else {
          // Increment retry count
          const updatedAction = { ...action, retryCount: action.retryCount + 1 };
          setPendingActions(prev => 
            prev.map(a => a.id === action.id ? updatedAction : a)
          );
          results.push({ 
            actionId: action.id, 
            success: false, 
            error: 'Will retry' 
          });
        }
      } catch (error) {
        console.error('[useOffline] Sync action failed:', error);
        results.push({ 
          actionId: action.id, 
          success: false, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
      }
    }

    const allSuccess = results.every(r => r.success);
    
    if (allSuccess) {
      setSyncStatus('synced');
      setLastSyncTime(new Date());
      setLastSyncError(null);
    } else {
      const hasErrors = results.some(r => !r.success && !r.error?.includes('Will retry'));
      if (hasErrors) {
        setSyncStatus('error');
        setLastSyncError('Some actions failed to sync');
      }
    }

    onSyncComplete?.(results);
    return allSuccess;
  }, [isOnline, pendingActions, maxRetries, removeAction, onSyncComplete]);

  // ============================================================================
  // Sync Individual Action
  // ============================================================================

  const syncAction = async (action: QueuedAction): Promise<boolean> => {
    switch (action.type) {
      case 'CREATE_SWAP':
        return syncCreateSwap(action.payload);
      case 'UPDATE_SWAP':
        return syncUpdateSwap(action.payload);
      case 'ACCEPT_SWAP':
        return syncAcceptSwap(action.payload);
      case 'DECLINE_SWAP':
        return syncDeclineSwap(action.payload);
      case 'CANCEL_SWAP':
        return syncCancelSwap(action.payload);
      case 'UPDATE_PROFILE':
        return syncUpdateProfile(action.payload);
      default:
        console.warn('[useOffline] Unknown action type:', action.type);
        return false;
    }
  };

  // Sync: Create Swap
  const syncCreateSwap = async (payload: any): Promise<boolean> => {
    const response = await fetch('/api/swaps', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return response.ok;
  };

  // Sync: Update Swap
  const syncUpdateSwap = async (payload: any): Promise<boolean> => {
    const response = await fetch(`/api/swaps/${payload.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload.data),
    });
    return response.ok;
  };

  // Sync: Accept Swap
  const syncAcceptSwap = async (payload: any): Promise<boolean> => {
    const response = await fetch(`/api/swaps/${payload.id}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return response.ok;
  };

  // Sync: Decline Swap
  const syncDeclineSwap = async (payload: any): Promise<boolean> => {
    const response = await fetch(`/api/swaps/${payload.id}/decline`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return response.ok;
  };

  // Sync: Cancel Swap
  const syncCancelSwap = async (payload: any): Promise<boolean> => {
    const response = await fetch(`/api/swaps/${payload.id}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return response.ok;
  };

  // Sync: Update Profile
  const syncUpdateProfile = async (payload: any): Promise<boolean> => {
    const response = await fetch('/api/user/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return response.ok;
  };

  // ============================================================================
  // Data Caching
  // ============================================================================

  const cacheData = useCallback(async <T,>(key: string, data: T): Promise<void> => {
    if (!dbRef.current) return;

    const cacheEntry = {
      key,
      data,
      timestamp: Date.now(),
    };

    await saveCacheEntry(dbRef.current, cacheEntry);
  }, []);

  const getCachedData = useCallback(async <T,>(key: string): Promise<T | null> => {
    if (!dbRef.current) return null;

    const entry = await getCacheEntry(dbRef.current, key);
    return entry ? entry.data as T : null;
  }, []);

  const clearCache = useCallback(async (): Promise<void> => {
    if (!dbRef.current) return;

    await clearAllCache(dbRef.current);
  }, []);

  // ============================================================================
  // Return Value
  // ============================================================================

  return {
    isOnline,
    isOffline,
    pendingActions,
    pendingCount,
    hasPendingActions,
    syncStatus,
    lastSyncTime,
    lastSyncError,
    queueAction,
    removeAction,
    clearQueue,
    syncNow,
    cacheData,
    getCachedData,
    clearCache,
  };
}

// ============================================================================
// IndexedDB Helpers
// ============================================================================

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      
      if (!db.objectStoreNames.contains(STORE_ACTIONS)) {
        const actionStore = db.createObjectStore(STORE_ACTIONS, { keyPath: 'id' });
        actionStore.createIndex('timestamp', 'timestamp', { unique: false });
        actionStore.createIndex('type', 'type', { unique: false });
      }
      
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        const cacheStore = db.createObjectStore(STORE_CACHE, { keyPath: 'key' });
        cacheStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
  });
}

function saveAction(db: IDBDatabase, action: QueuedAction): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_ACTIONS], 'readwrite');
    const store = transaction.objectStore(STORE_ACTIONS);
    const request = store.put(action);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function getAllActions(db: IDBDatabase): Promise<QueuedAction[]> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_ACTIONS], 'readonly');
    const store = transaction.objectStore(STORE_ACTIONS);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function deleteAction(db: IDBDatabase, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_ACTIONS], 'readwrite');
    const store = transaction.objectStore(STORE_ACTIONS);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function clearAllActions(db: IDBDatabase): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_ACTIONS], 'readwrite');
    const store = transaction.objectStore(STORE_ACTIONS);
    const request = store.clear();

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function saveCacheEntry(db: IDBDatabase, entry: any): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_CACHE], 'readwrite');
    const store = transaction.objectStore(STORE_CACHE);
    const request = store.put(entry);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function getCacheEntry(db: IDBDatabase, key: string): Promise<any | null> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_CACHE], 'readonly');
    const store = transaction.objectStore(STORE_CACHE);
    const request = store.get(key);

    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

function clearAllCache(db: IDBDatabase): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_CACHE], 'readwrite');
    const store = transaction.objectStore(STORE_CACHE);
    const request = store.clear();

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// ============================================================================
// Utility Functions
// ============================================================================

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export default useOffline;
