'use client';

import { useCallback, useEffect, useState } from 'react';

// ============================================================================
// Type Definitions
// ============================================================================

interface UsePWAReturn {
  // Installation Status
  isInstalled: boolean;
  canInstall: boolean;
  isInstallable: boolean;
  install: () => Promise<boolean>;
  dismissInstall: () => void;
  
  // Online Status
  isOnline: boolean;
  
  // Service Worker
  swRegistration: ServiceWorkerRegistration | null;
  updateAvailable: boolean;
  updateApp: () => Promise<void>;
  
  // Push Notifications
  pushPermission: NotificationPermission;
  isSubscribed: boolean;
  subscribeToNotifications: () => Promise<boolean>;
  unsubscribeFromNotifications: () => Promise<boolean>;
  
  // App Info
  appVersion: string;
  displayMode: 'browser' | 'standalone' | 'minimal-ui' | 'fullscreen';
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// ============================================================================
// Constants
// ============================================================================

const APP_VERSION = '2.0.0';
const INSTALL_DISMISS_KEY = 'shiftgenie-install-dismissed';
const INSTALL_DISMISS_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days

// ============================================================================
// Custom Hook: usePWA
// ============================================================================

/**
 * usePWA Hook
 * 
 * Provides comprehensive PWA functionality for ShiftGenie:
 * - Install prompt management
 * - Online/offline detection
 * - Service worker updates
 * - Push notification subscription
 * 
 * @example
 * ```tsx
 * const { isInstalled, canInstall, install, isOnline } = usePWA();
 * 
 * if (canInstall) {
 *   return <button onClick={install}>Install App</button>;
 * }
 * ```
 */
export function usePWA(): UsePWAReturn {
  // Installation State
  const [isInstalled, setIsInstalled] = useState(false);
  const [canInstall, setCanInstall] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);
  
  // Online State
  const [isOnline, setIsOnline] = useState(true);
  
  // Service Worker State
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  
  // Push Notification State
  const [pushPermission, setPushPermission] = useState<NotificationPermission>('default');
  const [pushSubscription, setPushSubscription] = useState<PushSubscription | null>(null);
  
  // Display Mode
  const [displayMode, setDisplayMode] = useState<UsePWAReturn['displayMode']>('browser');

  // ============================================================================
  // Display Mode Detection
  // ============================================================================

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const detectDisplayMode = () => {
      const modes: UsePWAReturn['displayMode'][] = ['standalone', 'fullscreen', 'minimal-ui'];
      
      for (const mode of modes) {
        if (window.matchMedia(`(display-mode: ${mode})`).matches) {
          setDisplayMode(mode);
          return;
        }
      }
      
      // Check for iOS standalone
      if ((window.navigator as any).standalone === true) {
        setDisplayMode('standalone');
        return;
      }
      
      setDisplayMode('browser');
    };

    detectDisplayMode();

    // Listen for display mode changes
    const mediaQueries = [
      '(display-mode: standalone)',
      '(display-mode: fullscreen)',
      '(display-mode: minimal-ui)',
    ];

    const listeners = mediaQueries.map(query => {
      const mql = window.matchMedia(query);
      const handler = () => detectDisplayMode();
      mql.addEventListener('change', handler);
      return () => mql.removeEventListener('change', handler);
    });

    return () => listeners.forEach(cleanup => cleanup());
  }, []);

  // ============================================================================
  // Installation Detection & Management
  // ============================================================================

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check if already installed
    const checkInstalled = () => {
      const isStandalone = 
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true;
      
      setIsInstalled(isStandalone);
      return isStandalone;
    };

    if (checkInstalled()) return;

    // Check if install was previously dismissed
    const checkDismissed = () => {
      const dismissed = localStorage.getItem(INSTALL_DISMISS_KEY);
      if (dismissed) {
        const dismissedAt = parseInt(dismissed, 10);
        if (Date.now() - dismissedAt < INSTALL_DISMISS_DURATION) {
          setIsDismissed(true);
          return true;
        }
        // Clear expired dismissal
        localStorage.removeItem(INSTALL_DISMISS_KEY);
      }
      return false;
    };

    checkDismissed();

    // Listen for install prompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
      setCanInstall(true);
    };

    // Listen for successful installation
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setCanInstall(false);
      setInstallEvent(null);
      localStorage.removeItem(INSTALL_DISMISS_KEY);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Install function
  const install = useCallback(async (): Promise<boolean> => {
    if (!installEvent) {
      console.warn('[usePWA] No install prompt available');
      return false;
    }

    try {
      await installEvent.prompt();
      const { outcome } = await installEvent.userChoice;
      
      setInstallEvent(null);
      setCanInstall(false);
      
      return outcome === 'accepted';
    } catch (error) {
      console.error('[usePWA] Install failed:', error);
      return false;
    }
  }, [installEvent]);

  // Dismiss install prompt
  const dismissInstall = useCallback(() => {
    setIsDismissed(true);
    localStorage.setItem(INSTALL_DISMISS_KEY, Date.now().toString());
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
      if (swRegistration && 'sync' in swRegistration) {
        (swRegistration.sync as { register: (tag: string) => Promise<void> }).register('sync-swap-offers').catch(console.error);
      }
    };

    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [swRegistration]);

  // ============================================================================
  // Service Worker Management
  // ============================================================================

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;

    const registerSW = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        setSwRegistration(registration);

        // Check for updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setUpdateAvailable(true);
              }
            });
          }
        });
      } catch (error) {
        console.error('[usePWA] SW registration failed:', error);
      }
    };

    registerSW();
  }, []);

  // Update the app
  const updateApp = useCallback(async () => {
    if (!swRegistration) return;

    if (swRegistration.waiting) {
      swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }

    await swRegistration.update();
    window.location.reload();
  }, [swRegistration]);

  // ============================================================================
  // Push Notification Management
  // ============================================================================

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('Notification' in window)) return;

    setPushPermission(Notification.permission);

    // Check existing subscription
    const checkSubscription = async () => {
      if (!swRegistration) return;
      
      try {
        const subscription = await swRegistration.pushManager.getSubscription();
        setPushSubscription(subscription);
      } catch (error) {
        console.error('[usePWA] Failed to get push subscription:', error);
      }
    };

    checkSubscription();
  }, [swRegistration]);

  // Subscribe to push notifications
  const subscribeToNotifications = useCallback(async (): Promise<boolean> => {
    if (!swRegistration) return false;
    if (!('PushManager' in window)) return false;

    // Request permission if needed
    if (Notification.permission !== 'granted') {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);
      if (permission !== 'granted') return false;
    }

    try {
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidKey) {
        console.error('[usePWA] VAPID key not configured');
        return false;
      }

      const subscription = await swRegistration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey) as BufferSource,
      });

      // Send to server
      await fetch('/api/notifications/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscription),
      });

      setPushSubscription(subscription);
      return true;
    } catch (error) {
      console.error('[usePWA] Subscribe failed:', error);
      return false;
    }
  }, [swRegistration]);

  // Unsubscribe from push notifications
  const unsubscribeFromNotifications = useCallback(async (): Promise<boolean> => {
    if (!pushSubscription) return true;

    try {
      await pushSubscription.unsubscribe();
      
      await fetch('/api/notifications/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: pushSubscription.endpoint }),
      });

      setPushSubscription(null);
      return true;
    } catch (error) {
      console.error('[usePWA] Unsubscribe failed:', error);
      return false;
    }
  }, [pushSubscription]);

  // ============================================================================
  // Computed Values
  // ============================================================================

  const isInstallable = canInstall && !isDismissed && !isInstalled;
  const isSubscribed = pushSubscription !== null;

  // ============================================================================
  // Return Value
  // ============================================================================

  return {
    isInstalled,
    canInstall,
    isInstallable,
    install,
    dismissInstall,
    isOnline,
    swRegistration,
    updateAvailable,
    updateApp,
    pushPermission,
    isSubscribed,
    subscribeToNotifications,
    unsubscribeFromNotifications,
    appVersion: APP_VERSION,
    displayMode,
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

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

export default usePWA;
