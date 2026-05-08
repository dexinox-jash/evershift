'use client';

import React, { 
  createContext, 
  useContext, 
  useEffect, 
  useState, 
  useCallback,
  ReactNode 
} from 'react';

// ============================================================================
// Type Definitions
// ============================================================================

interface PWAContextType {
  // Service Worker
  swRegistration: ServiceWorkerRegistration | null;
  swUpdateAvailable: boolean;
  updateServiceWorker: () => Promise<void>;
  
  // Online/Offline Status
  isOnline: boolean;
  
  // Install Prompt
  canInstall: boolean;
  isInstalled: boolean;
  installPrompt: () => Promise<boolean>;
  dismissInstallPrompt: () => void;
  
  // Push Notifications
  pushPermission: NotificationPermission;
  pushSubscription: PushSubscription | null;
  requestPushPermission: () => Promise<boolean>;
  subscribeToPush: () => Promise<boolean>;
  unsubscribeFromPush: () => Promise<boolean>;
  
  // Background Sync
  syncStatus: 'idle' | 'syncing' | 'error';
  triggerSync: () => Promise<void>;
}

interface PWAProviderProps {
  children: ReactNode;
}

// Background Sync API extension
interface ServiceWorkerRegistrationWithSync extends ServiceWorkerRegistration {
  sync: {
    register(tag: string): Promise<void>;
  };
}

// ============================================================================
// Context Creation
// ============================================================================

const PWAContext = createContext<PWAContextType | undefined>(undefined);

// ============================================================================
// PWA Provider Component
// ============================================================================

export function PWAProvider({ children }: PWAProviderProps) {
  // Service Worker State
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(false);
  
  // Online/Offline State
  const [isOnline, setIsOnline] = useState(true);
  
  // Install Prompt State
  const [canInstall, setCanInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installPromptEvent, setInstallPromptEvent] = useState<Event | null>(null);
  const [installDismissed, setInstallDismissed] = useState(false);
  
  // Push Notification State
  const [pushPermission, setPushPermission] = useState<NotificationPermission>('default');
  const [pushSubscription, setPushSubscription] = useState<PushSubscription | null>(null);
  
  // Background Sync State
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'error'>('idle');

  // ============================================================================
  // Service Worker Registration
  // ============================================================================

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) {
      console.log('[PWA] Service workers not supported');
      return;
    }

    const registerSW = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
          updateViaCache: 'imports',
        });

        console.log('[PWA] Service Worker registered:', registration.scope);
        setSwRegistration(registration);

        // Handle updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                console.log('[PWA] Service Worker update available');
                setSwUpdateAvailable(true);
              }
            });
          }
        });

        // Check for existing controller (means SW is active)
        if (navigator.serviceWorker.controller) {
          console.log('[PWA] Service Worker is active');
        }

        // Listen for messages from SW
        navigator.serviceWorker.addEventListener('message', (event) => {
          handleSWMessage(event.data);
        });

      } catch (error) {
        console.error('[PWA] Service Worker registration failed:', error);
      }
    };

    registerSW();

    // Cleanup
    return () => {
      // Note: We don't unregister the SW on unmount as it should persist
    };
  }, []);

  // Handle messages from Service Worker
  const handleSWMessage = useCallback((data: any) => {
    switch (data.type) {
      case 'SYNC_COMPLETE':
        setSyncStatus('idle');
        // Could trigger a toast notification here
        break;
      case 'NOTIFICATION_CLICK':
        // Handle notification click in app context
        console.log('[PWA] Notification clicked:', data);
        break;
      default:
        console.log('[PWA] Message from SW:', data);
    }
  }, []);

  // Update Service Worker
  const updateServiceWorker = useCallback(async () => {
    if (!swRegistration) return;
    
    try {
      await swRegistration.update();
      
      if (swRegistration.waiting) {
        swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      
      setSwUpdateAvailable(false);
      window.location.reload();
    } catch (error) {
      console.error('[PWA] Failed to update Service Worker:', error);
    }
  }, [swRegistration]);

  // ============================================================================
  // Online/Offline Detection
  // ============================================================================

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      console.log('[PWA] Connection restored');
      setIsOnline(true);
      // Trigger background sync when back online
      triggerSync();
    };

    const handleOffline = () => {
      console.log('[PWA] Connection lost');
      setIsOnline(false);
    };

    // Set initial state
    setIsOnline(navigator.onLine);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // ============================================================================
  // Install Prompt Management
  // ============================================================================

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check if app is already installed
    const checkInstalled = () => {
      if (window.matchMedia('(display-mode: standalone)').matches) {
        setIsInstalled(true);
        return true;
      }
      if ((window.navigator as any).standalone === true) {
        setIsInstalled(true);
        return true;
      }
      return false;
    };

    // Check on mount
    if (checkInstalled()) return;

    // Check if user previously dismissed the prompt
    const dismissed = localStorage.getItem('shiftgenie-install-dismissed');
    if (dismissed) {
      const dismissedTime = parseInt(dismissed, 10);
      const oneDay = 24 * 60 * 60 * 1000;
      if (Date.now() - dismissedTime < oneDay * 7) {
        setInstallDismissed(true);
      }
    }

    // Listen for beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e);
      setCanInstall(true);
      console.log('[PWA] Install prompt available');
    };

    // Listen for appinstalled event
    const handleAppInstalled = () => {
      console.log('[PWA] App was installed');
      setIsInstalled(true);
      setCanInstall(false);
      setInstallPromptEvent(null);
      localStorage.removeItem('shiftgenie-install-dismissed');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Install prompt function
  const installPrompt = useCallback(async (): Promise<boolean> => {
    if (!installPromptEvent) return false;

    const promptEvent = installPromptEvent as any;
    promptEvent.prompt();

    const { outcome } = await promptEvent.userChoice;
    console.log('[PWA] Install prompt outcome:', outcome);

    setInstallPromptEvent(null);
    setCanInstall(false);

    return outcome === 'accepted';
  }, [installPromptEvent]);

  // Dismiss install prompt
  const dismissInstallPrompt = useCallback(() => {
    setInstallDismissed(true);
    localStorage.setItem('shiftgenie-install-dismissed', Date.now().toString());
  }, []);

  // ============================================================================
  // Push Notification Management
  // ============================================================================

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('Notification' in window)) {
      console.log('[PWA] Notifications not supported');
      return;
    }

    // Set initial permission state
    setPushPermission(Notification.permission);

    // Check for existing subscription
    const checkSubscription = async () => {
      if (!swRegistration) return;
      
      try {
        const subscription = await swRegistration.pushManager.getSubscription();
        setPushSubscription(subscription);
      } catch (error) {
        console.error('[PWA] Failed to get push subscription:', error);
      }
    };

    checkSubscription();
  }, [swRegistration]);

  // Request push permission
  const requestPushPermission = useCallback(async (): Promise<boolean> => {
    if (!('Notification' in window)) return false;

    try {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);
      return permission === 'granted';
    } catch (error) {
      console.error('[PWA] Failed to request notification permission:', error);
      return false;
    }
  }, []);

  // Subscribe to push notifications
  const subscribeToPush = useCallback(async (): Promise<boolean> => {
    if (!swRegistration) return false;
    if (pushPermission !== 'granted') {
      const granted = await requestPushPermission();
      if (!granted) return false;
    }

    try {
      // Replace with your VAPID public key
      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      
      if (!vapidPublicKey) {
        console.error('[PWA] VAPID public key not configured');
        return false;
      }

      const subscription = await swRegistration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as unknown as BufferSource,
      });

      // Send subscription to server
      await fetch('/api/notifications/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription),
      });

      setPushSubscription(subscription);
      console.log('[PWA] Push subscription created');
      return true;

    } catch (error) {
      console.error('[PWA] Failed to subscribe to push:', error);
      return false;
    }
  }, [swRegistration, pushPermission, requestPushPermission]);

  // Unsubscribe from push notifications
  const unsubscribeFromPush = useCallback(async (): Promise<boolean> => {
    if (!pushSubscription) return true;

    try {
      await pushSubscription.unsubscribe();

      // Remove subscription from server
      await fetch('/api/notifications/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: pushSubscription.endpoint }),
      });

      setPushSubscription(null);
      console.log('[PWA] Push subscription removed');
      return true;

    } catch (error) {
      console.error('[PWA] Failed to unsubscribe from push:', error);
      return false;
    }
  }, [pushSubscription]);

  // ============================================================================
  // Background Sync
  // ============================================================================

  const triggerSync = useCallback(async () => {
    if (!swRegistration) return;
    if (!('sync' in swRegistration)) {
      console.log('[PWA] Background sync not supported');
      return;
    }

    try {
      setSyncStatus('syncing');
      await (swRegistration as ServiceWorkerRegistrationWithSync).sync.register('sync-swap-offers');
      console.log('[PWA] Background sync registered');
    } catch (error) {
      console.error('[PWA] Failed to register sync:', error);
      setSyncStatus('error');
    }
  }, [swRegistration]);

  // ============================================================================
  // Context Value
  // ============================================================================

  const contextValue: PWAContextType = {
    swRegistration,
    swUpdateAvailable,
    updateServiceWorker,
    isOnline,
    canInstall: canInstall && !installDismissed && !isInstalled,
    isInstalled,
    installPrompt,
    dismissInstallPrompt,
    pushPermission,
    pushSubscription,
    requestPushPermission,
    subscribeToPush,
    unsubscribeFromPush,
    syncStatus,
    triggerSync,
  };

  return (
    <PWAContext.Provider value={contextValue}>
      {children}
    </PWAContext.Provider>
  );
}

// ============================================================================
// Custom Hook
// ============================================================================

export function usePWA(): PWAContextType {
  const context = useContext(PWAContext);
  
  if (context === undefined) {
    throw new Error('usePWA must be used within a PWAProvider');
  }
  
  return context;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Convert URL-safe base64 to Uint8Array
 * Required for VAPID key conversion
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}

export default PWAProvider;
