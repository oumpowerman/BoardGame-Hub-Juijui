import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAyutthayaTapRelease } from './useAyutthayaOrbitGestures';
import { AYUTTHAYA_DARK_MODAL_PROPS } from '../modals/ayutthayaModalTheme';

describe('evaluateAyutthayaTapRelease', () => {
  it('accepts clean single-pointer taps within 10px radius', () => {
    assert.equal(
      evaluateAyutthayaTapRelease({
        eventType: 'pointerup',
        wasTracked: true,
        remainingPointers: 0,
        moved: false,
        wasMultiTouch: false,
        startX: 120,
        startY: 200,
        endX: 126,
        endY: 205,
      }),
      true
    );
  });

  it('rejects pointercancel, drags > 10px, multi-touch pinch, and untracked pointers', () => {
    assert.equal(
      evaluateAyutthayaTapRelease({
        eventType: 'pointercancel',
        wasTracked: true,
        remainingPointers: 0,
        moved: false,
        wasMultiTouch: false,
        startX: 100,
        startY: 100,
        endX: 100,
        endY: 100,
      }),
      false
    );

    assert.equal(
      evaluateAyutthayaTapRelease({
        eventType: 'pointerup',
        wasTracked: true,
        remainingPointers: 0,
        moved: false,
        wasMultiTouch: false,
        startX: 100,
        startY: 100,
        endX: 112,
        endY: 100,
      }),
      false
    );

    assert.equal(
      evaluateAyutthayaTapRelease({
        eventType: 'pointerup',
        wasTracked: true,
        remainingPointers: 0,
        moved: false,
        wasMultiTouch: true,
        startX: 100,
        startY: 100,
        endX: 101,
        endY: 101,
      }),
      false
    );

    assert.equal(
      evaluateAyutthayaTapRelease({
        eventType: 'pointerup',
        wasTracked: false,
        remainingPointers: 0,
        moved: false,
        wasMultiTouch: false,
        startX: 100,
        startY: 100,
        endX: 100,
        endY: 100,
      }),
      false
    );
  });
});

describe('AYUTTHAYA_DARK_MODAL_PROPS', () => {
  it('enforces dark navy background and bright header/body text tokens over BaseModal light defaults', () => {
    assert.ok(AYUTTHAYA_DARK_MODAL_PROPS.className.includes('!from-[#0E1E38]'));
    assert.ok(AYUTTHAYA_DARK_MODAL_PROPS.className.includes('!text-[#F5EFE0]'));
    assert.ok(
      AYUTTHAYA_DARK_MODAL_PROPS.headerClassName.includes('[&_h3]:!text-amber-100')
    );
  });
});
