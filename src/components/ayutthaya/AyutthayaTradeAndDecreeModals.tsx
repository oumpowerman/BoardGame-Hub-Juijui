import React, { Suspense, lazy, useEffect } from 'react';
import { prefetchOnIdle } from '../../utils/prefetchOnIdle';
import type { AyutthayaTradeModalProps } from './modals/AyutthayaTradeModal';
import type { AyutthayaDecreeModalProps } from './modals/AyutthayaDecreeModal';
import type { AyutthayaMonsoonDiscardModalProps } from './modals/AyutthayaMonsoonDiscardModal';
import type { AyutthayaMonsoonStealModalProps } from './modals/AyutthayaMonsoonStealModal';
import type { AyutthayaRuleGuideModalProps } from './modals/AyutthayaRuleGuideModal';

const loadTradeModal = () => import('./modals/AyutthayaTradeModal');
const loadDecreeModal = () => import('./modals/AyutthayaDecreeModal');
const loadMonsoonDiscardModal = () =>
  import('./modals/AyutthayaMonsoonDiscardModal');
const loadMonsoonStealModal = () =>
  import('./modals/AyutthayaMonsoonStealModal');
const loadRuleGuideModal = () => import('./modals/AyutthayaRuleGuideModal');

const LazyTradeModalInner = lazy(() =>
  loadTradeModal().then((m) => ({ default: m.AyutthayaTradeModal }))
);
const LazyDecreeModalInner = lazy(() =>
  loadDecreeModal().then((m) => ({ default: m.AyutthayaDecreeModal }))
);
const LazyMonsoonDiscardModalInner = lazy(() =>
  loadMonsoonDiscardModal().then((m) => ({
    default: m.AyutthayaMonsoonDiscardModal,
  }))
);
const LazyMonsoonStealModalInner = lazy(() =>
  loadMonsoonStealModal().then((m) => ({
    default: m.AyutthayaMonsoonStealModal,
  }))
);
const LazyRuleGuideModalInner = lazy(() =>
  loadRuleGuideModal().then((m) => ({ default: m.AyutthayaRuleGuideModal }))
);

export function prefetchAyutthayaModals(): void {
  prefetchOnIdle('ayutthaya-modals', [
    loadTradeModal,
    loadDecreeModal,
    loadMonsoonDiscardModal,
    loadMonsoonStealModal,
    loadRuleGuideModal,
  ]);
}

export const AyutthayaTradeModal: React.FC<AyutthayaTradeModalProps> = (
  props
) => {
  useEffect(() => {
    prefetchAyutthayaModals();
  }, []);

  if (!props.isOpen) return null;
  return (
    <Suspense fallback={null}>
      <LazyTradeModalInner {...props} />
    </Suspense>
  );
};

export const AyutthayaDecreeModal: React.FC<AyutthayaDecreeModalProps> = (
  props
) => {
  useEffect(() => {
    prefetchAyutthayaModals();
  }, []);

  if (!props.isOpen) return null;
  return (
    <Suspense fallback={null}>
      <LazyDecreeModalInner {...props} />
    </Suspense>
  );
};

export const AyutthayaMonsoonDiscardModal: React.FC<
  AyutthayaMonsoonDiscardModalProps
> = (props) => {
  useEffect(() => {
    prefetchAyutthayaModals();
  }, []);

  if (!props.isOpen) return null;
  return (
    <Suspense fallback={null}>
      <LazyMonsoonDiscardModalInner {...props} />
    </Suspense>
  );
};

export const AyutthayaMonsoonStealModal: React.FC<
  AyutthayaMonsoonStealModalProps
> = (props) => {
  useEffect(() => {
    prefetchAyutthayaModals();
  }, []);

  if (!props.isOpen) return null;
  return (
    <Suspense fallback={null}>
      <LazyMonsoonStealModalInner {...props} />
    </Suspense>
  );
};

export const AyutthayaRuleGuideModal: React.FC<AyutthayaRuleGuideModalProps> = (
  props
) => {
  useEffect(() => {
    prefetchAyutthayaModals();
  }, []);

  if (!props.isOpen) return null;
  return (
    <Suspense fallback={null}>
      <LazyRuleGuideModalInner {...props} />
    </Suspense>
  );
};
