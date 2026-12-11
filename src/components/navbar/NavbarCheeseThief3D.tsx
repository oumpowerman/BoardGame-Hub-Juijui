import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  createNavbarHeistController,
  NavbarAnchorTelemetry,
  NavbarHeistController,
  NavbarHoveredZone,
} from './navbarHeistEngine';
import {
  createNavbarDomPhysicsBridge,
  NavbarDomPhysicsBridge,
} from './navbarDomPhysics';

interface NavbarCheeseThief3DProps {
  headerRef: React.RefObject<HTMLElement | null>;
  brandAnchorRef: React.RefObject<HTMLElement | null>;
  profileTriggerRef: React.RefObject<HTMLElement | null>;
  hoveredZone: NavbarHoveredZone;
  isMenuOpen: boolean;
}

export const NavbarCheeseThief3D: React.FC<NavbarCheeseThief3DProps> = ({
  headerRef,
  brandAnchorRef,
  profileTriggerRef,
  hoveredZone,
  isMenuOpen,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<NavbarHeistController | null>(null);
  const physicsBridgeRef = useRef<NavbarDomPhysicsBridge | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());

  const hoveredZoneRef = useRef<NavbarHoveredZone>(hoveredZone);
  const isMenuOpenRef = useRef<boolean>(isMenuOpen);

  hoveredZoneRef.current = hoveredZone;
  isMenuOpenRef.current = isMenuOpen;

  const buildTelemetry = (
    bridge: NavbarDomPhysicsBridge
  ): NavbarAnchorTelemetry => {
    const headerEl = headerRef.current;
    const headerRect = headerEl?.getBoundingClientRect();
    const barWidth = headerRect?.width || window.innerWidth || 375;
    const barHeight = headerRect?.height || 56;
    const measured = bridge.remeasure();

    return {
      barWidth,
      barHeight,
      brandLeftPx: measured.brandLeftPx,
      brandRightPx: measured.brandRightPx,
      brandLetterCentersPx: measured.brandLetterCentersPx,
      profileLeftPx: measured.profileLeftPx,
      profileCenterPx: measured.profileCenterPx,
      hoveredZone: hoveredZoneRef.current,
      isMenuOpen: isMenuOpenRef.current,
    };
  };

  useEffect(() => {
    const container = mountRef.current;
    const headerEl = headerRef.current;
    if (!container || !headerEl) return;

    const bridge = createNavbarDomPhysicsBridge({
      headerEl,
      brandContainerEl: brandAnchorRef.current,
      profileTriggerEl: profileTriggerRef.current,
    });
    physicsBridgeRef.current = bridge;

    const controller = createNavbarHeistController(
      container,
      buildTelemetry(bridge),
      {
        reducedMotion: prefersReducedMotion,
        onContactFrame: (contact, dt, reduced) => {
          bridge.step(dt, contact, reduced);
        },
      }
    );
    controllerRef.current = controller;

    const syncBounds = () => {
      controller.updateTelemetry(buildTelemetry(bridge));
    };

    const resizeObserver = new ResizeObserver(syncBounds);
    resizeObserver.observe(headerEl);
    if (brandAnchorRef.current) resizeObserver.observe(brandAnchorRef.current);
    if (profileTriggerRef.current) {
      resizeObserver.observe(profileTriggerRef.current);
    }

    // Re-measure once fonts settle so glyph rects match final typography precisely
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (controllerRef.current === controller) {
          syncBounds();
        }
      });
    }

    const handleVisibilityChange = () => {
      controller.setPaused(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Pass-through tap-to-tease listener on non-button header space
    const handleHeaderPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, a, [role="menu"], input, select')) {
        return;
      }
      const rect = headerEl.getBoundingClientRect();
      controller.tryInteractAtClientPoint(event.clientX, event.clientY, rect);
    };
    headerEl.addEventListener('pointerdown', handleHeaderPointerDown);

    return () => {
      headerEl.removeEventListener('pointerdown', handleHeaderPointerDown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver.disconnect();
      controller.dispose();
      bridge.resetTransforms();
      controllerRef.current = null;
      physicsBridgeRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const bridge = physicsBridgeRef.current;
    if (!bridge || !controllerRef.current) return;
    controllerRef.current.updateTelemetry(buildTelemetry(bridge));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoveredZone, isMenuOpen]);

  useEffect(() => {
    controllerRef.current?.setReducedMotion(prefersReducedMotion);
    if (prefersReducedMotion) {
      physicsBridgeRef.current?.resetTransforms();
    }
  }, [prefersReducedMotion]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="absolute inset-0 z-20 pointer-events-none overflow-hidden select-none"
    />
  );
};
