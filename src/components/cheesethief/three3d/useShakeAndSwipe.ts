import { useCallback, useEffect, useRef, useState } from 'react';

interface DeviceMotionEventiOS extends DeviceMotionEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function useShakeAndSwipe(options: {
  enabled: boolean;
  onTrigger: () => void;
  shakeThreshold?: number;
  cooldownMs?: number;
}) {
  const {
    enabled,
    onTrigger,
    shakeThreshold = 15.5,
    cooldownMs = 1300,
  } = options;

  const onTriggerRef = useRef(onTrigger);
  onTriggerRef.current = onTrigger;

  const lastTriggerRef = useRef<number>(0);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const [needsMotionPermission, setNeedsMotionPermission] = useState<boolean>(
    () => {
      if (typeof window === 'undefined') return false;
      const DME = window.DeviceMotionEvent as unknown as
        | { requestPermission?: () => Promise<'granted' | 'denied'> }
        | undefined;
      return typeof DME?.requestPermission === 'function';
    }
  );
  const [motionGranted, setMotionGranted] = useState<boolean>(
    () => !needsMotionPermission
  );

  const fireWithCooldown = useCallback(() => {
    const now = Date.now();
    if (now - lastTriggerRef.current < cooldownMs) return;
    lastTriggerRef.current = now;
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(35);
      }
    } catch {
      // Ignore haptic restriction
    }
    onTriggerRef.current();
  }, [cooldownMs]);

  const requestMotionPermission = useCallback(async () => {
    try {
      const DME = window.DeviceMotionEvent as unknown as DeviceMotionEventiOS & {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DME?.requestPermission === 'function') {
        const result = await DME.requestPermission();
        if (result === 'granted') {
          setMotionGranted(true);
          setNeedsMotionPermission(false);
          return true;
        }
      }
    } catch {
      // Ignore permission rejection
    }
    return false;
  }, []);

  // Phone shake listener (DeviceMotionEvent)
  useEffect(() => {
    if (!enabled || !motionGranted || typeof window === 'undefined') return;

    let lastX = 0;
    let lastY = 0;
    let lastZ = 0;
    let initialized = false;

    const handleMotion = (ev: DeviceMotionEvent) => {
      const acc = ev.accelerationIncludingGravity || ev.acceleration;
      if (!acc) return;
      const x = acc.x ?? 0;
      const y = acc.y ?? 0;
      const z = acc.z ?? 0;

      if (!initialized) {
        lastX = x;
        lastY = y;
        lastZ = z;
        initialized = true;
        return;
      }

      const delta =
        Math.abs(x - lastX) + Math.abs(y - lastY) + Math.abs(z - lastZ);
      lastX = x;
      lastY = y;
      lastZ = z;

      if (delta > shakeThreshold) {
        fireWithCooldown();
      }
    };

    window.addEventListener('devicemotion', handleMotion, { passive: true });
    return () => {
      window.removeEventListener('devicemotion', handleMotion);
    };
  }, [enabled, motionGranted, shakeThreshold, fireWithCooldown]);

  const bindSwipeHandlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (!enabled) return;
      pointerStartRef.current = { x: e.clientX, y: e.clientY };
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!enabled || !pointerStartRef.current) return;
      const dx = e.clientX - pointerStartRef.current.x;
      const dy = e.clientY - pointerStartRef.current.y;
      if (Math.hypot(dx, dy) >= 48) {
        pointerStartRef.current = null;
        fireWithCooldown();
      }
    },
    onPointerUp: () => {
      pointerStartRef.current = null;
    },
    onPointerCancel: () => {
      pointerStartRef.current = null;
    },
  };

  return {
    needsMotionPermission,
    motionGranted,
    requestMotionPermission,
    bindSwipeHandlers,
  };
}
