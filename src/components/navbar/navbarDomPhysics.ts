export interface NavbarContactSnapshot {
  mouseVisible: boolean;
  mousePx: number;
  mouseVxPx: number;
  mouseAirY: number;
  cheeseVisible: boolean;
  cheeseOnGround: boolean;
  cheesePx: number;
  cheeseAirY: number;
  cheeseLanded: boolean;
  cheeseTugged: boolean;
  cheeseBounced: boolean;
}

interface SpringGlyphBody {
  el: HTMLElement;
  centerPx: number;
  widthPx: number;
  y: number;
  vy: number;
  rot: number;
  vRot: number;
  scaleY: number;
  vScaleY: number;
  lastBumpedAt: number;
}

interface SpringFrameBody {
  el: HTMLElement;
  leftPx: number;
  rightPx: number;
  centerPx: number;
  widthPx: number;
  y: number;
  vy: number;
  rot: number;
  vRot: number;
  x: number;
  vx: number;
}

export interface NavbarDomPhysicsBridge {
  remeasure: () => {
    brandLeftPx: number;
    brandRightPx: number;
    brandLetterCentersPx: number[];
    profileLeftPx: number;
    profileCenterPx: number;
  };
  step: (dt: number, contact: NavbarContactSnapshot, reducedMotion: boolean) => void;
  resetTransforms: () => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function createNavbarDomPhysicsBridge(params: {
  headerEl: HTMLElement;
  brandContainerEl: HTMLElement | null;
  profileTriggerEl: HTMLElement | null;
}): NavbarDomPhysicsBridge {
  const { headerEl, brandContainerEl, profileTriggerEl } = params;

  let glyphs: SpringGlyphBody[] = [];
  let profileBody: SpringFrameBody | null = null;
  let elapsedSec = 0;

  const collectAndMeasure = () => {
    const headerRect = headerEl.getBoundingClientRect();
    const headerLeft = headerRect.left;
    const barWidth = headerRect.width || window.innerWidth || 375;

    const existingByEl = new Map<HTMLElement, SpringGlyphBody>();
    for (const g of glyphs) {
      existingByEl.set(g.el, g);
    }

    const nextGlyphs: SpringGlyphBody[] = [];
    const letterCenters: number[] = [];

    if (brandContainerEl) {
      const glyphEls = brandContainerEl.querySelectorAll<HTMLElement>(
        '[data-brand-glyph="true"]'
      );
      glyphEls.forEach((el) => {
        // Temporarily clear transform during measurement so resting rects never drift
        const prevTransform = el.style.transform;
        if (prevTransform) el.style.transform = '';
        const rect = el.getBoundingClientRect();
        if (prevTransform) el.style.transform = prevTransform;

        const centerPx = rect.left - headerLeft + rect.width * 0.5;
        const widthPx = Math.max(rect.width, 8);
        letterCenters.push(centerPx);

        const prev = existingByEl.get(el);
        if (prev) {
          prev.centerPx = centerPx;
          prev.widthPx = widthPx;
          nextGlyphs.push(prev);
        } else {
          nextGlyphs.push({
            el,
            centerPx,
            widthPx,
            y: 0,
            vy: 0,
            rot: 0,
            vRot: 0,
            scaleY: 1,
            vScaleY: 0,
            lastBumpedAt: -10,
          });
        }
      });
    }
    glyphs = nextGlyphs;

    let brandLeftPx = 42;
    let brandRightPx = Math.min(180, barWidth * 0.42);
    if (brandContainerEl) {
      const bRect = brandContainerEl.getBoundingClientRect();
      brandLeftPx = Math.max(12, bRect.left - headerLeft);
      brandRightPx = Math.max(brandLeftPx + 40, bRect.right - headerLeft);
    }

    let profileLeftPx = Math.max(barWidth - 72, barWidth * 0.72);
    let profileCenterPx = barWidth - 36;

    if (profileTriggerEl) {
      const prevTransform = profileTriggerEl.style.transform;
      if (prevTransform) profileTriggerEl.style.transform = '';
      const pRect = profileTriggerEl.getBoundingClientRect();
      if (prevTransform) profileTriggerEl.style.transform = prevTransform;

      const leftPx = pRect.left - headerLeft;
      const rightPx = pRect.right - headerLeft;
      const widthPx = Math.max(pRect.width, 36);
      const centerPx = leftPx + widthPx * 0.5;

      profileLeftPx = leftPx;
      profileCenterPx = centerPx;

      if (profileBody && profileBody.el === profileTriggerEl) {
        profileBody.leftPx = leftPx;
        profileBody.rightPx = rightPx;
        profileBody.centerPx = centerPx;
        profileBody.widthPx = widthPx;
      } else {
        profileBody = {
          el: profileTriggerEl,
          leftPx,
          rightPx,
          centerPx,
          widthPx,
          y: 0,
          vy: 0,
          rot: 0,
          vRot: 0,
          x: 0,
          vx: 0,
        };
      }
    } else {
      profileBody = null;
    }

    return {
      brandLeftPx,
      brandRightPx,
      brandLetterCentersPx: letterCenters,
      profileLeftPx,
      profileCenterPx,
    };
  };

  const resetTransforms = () => {
    for (const g of glyphs) {
      g.y = 0;
      g.vy = 0;
      g.rot = 0;
      g.vRot = 0;
      g.scaleY = 1;
      g.vScaleY = 0;
      g.el.style.transform = '';
    }
    if (profileBody) {
      profileBody.y = 0;
      profileBody.vy = 0;
      profileBody.rot = 0;
      profileBody.vRot = 0;
      profileBody.x = 0;
      profileBody.vx = 0;
      profileBody.el.style.transform = '';
    }
  };

  const step = (
    dt: number,
    contact: NavbarContactSnapshot,
    reducedMotion: boolean
  ) => {
    if (reducedMotion || dt <= 0) {
      resetTransforms();
      return;
    }

    const safeDt = Math.min(dt, 0.04);
    elapsedSec += safeDt;

    // 1. Per-letter physical spring integration
    const letterStiffness = 260;
    const letterDamping = 17;
    const rotStiffness = 210;
    const rotDamping = 14;
    const scaleStiffness = 280;
    const scaleDamping = 18;

    const mouseSpeed = Math.abs(contact.mouseVxPx);
    const mouseDir =
      mouseSpeed > 6 ? Math.sign(contact.mouseVxPx) : 0;

    for (let i = 0; i < glyphs.length; i++) {
      const g = glyphs[i];
      let targetY = 0;
      let targetRot = 0;
      let targetScaleY = 1;

      // Weight depression when cheese sits resting on/touching this letter
      if (contact.cheeseVisible && contact.cheeseOnGround) {
        const dxCheese = contact.cheesePx - g.centerPx;
        const absDx = Math.abs(dxCheese);
        const radius = Math.max(g.widthPx * 1.45, 22);
        if (absDx < radius) {
          const proximity = 1 - absDx / radius;
          const weightCurve = proximity * proximity;
          targetY += 4.8 * weightCurve;
          targetScaleY -= 0.11 * weightCurve;
          // Slight tilt toward side where cheese edge presses
          targetRot += clamp((dxCheese / radius) * 11, -10, 10) * proximity;

          if (contact.cheeseLanded) {
            g.vy += 88 * proximity;
            g.vScaleY -= 2.1 * proximity;
            g.vRot += clamp(dxCheese * 4.5, -140, 140) * proximity;
          } else if (contact.cheeseBounced) {
            g.vy += 68 * proximity;
            g.vScaleY -= 1.6 * proximity;
            g.vRot += (dxCheese >= 0 ? 110 : -110) * proximity;
          }
        }
      }

      // Snap-recoil impulse when mouse yanks cheese off this letter
      if (contact.cheeseTugged) {
        const dxTug = contact.cheesePx - g.centerPx;
        const absDx = Math.abs(dxTug);
        if (absDx < 28) {
          const proximity = 1 - absDx / 28;
          g.vy -= 92 * proximity; // Upward elastic spring-back as weight disappears
          g.vScaleY += 2.2 * proximity;
          g.vRot += (mouseDir || 1) * 145 * proximity;
        }
      }

      // Mouse stepping on / bumping through this exact letter
      if (contact.mouseVisible && contact.mouseAirY < 0.34) {
        const dxMouse = g.centerPx - contact.mousePx;
        const absDx = Math.abs(dxMouse);
        const hitRadius = Math.max(g.widthPx * 1.25, 19);

        if (absDx < hitRadius) {
          const proximity = 1 - absDx / hitRadius;
          const stepWeight = proximity * (0.65 + clamp(mouseSpeed / 260, 0, 0.85));

          // Continuous underfoot depression while mouse stands/crosses
          targetY += 3.8 * proximity;
          targetScaleY -= 0.09 * proximity;
          targetRot +=
            (mouseDir !== 0 ? mouseDir * 9.5 : Math.sign(dxMouse) * 5.5) *
            proximity;

          // Discrete directional bump impulse on fresh entry / fast stride
          if (mouseSpeed > 18 && elapsedSec - g.lastBumpedAt > 0.22) {
            g.lastBumpedAt = elapsedSec;
            g.vy += 58 * stepWeight;
            g.vScaleY -= 1.45 * stepWeight;
            g.vRot += (mouseDir || 1) * 135 * stepWeight;
          }
        }
      }

      // Second-order damped spring update
      const ay = (targetY - g.y) * letterStiffness - g.vy * letterDamping;
      g.vy += ay * safeDt;
      g.y += g.vy * safeDt;

      const aRot = (targetRot - g.rot) * rotStiffness - g.vRot * rotDamping;
      g.vRot += aRot * safeDt;
      g.rot += g.vRot * safeDt;

      const aScale =
        (targetScaleY - g.scaleY) * scaleStiffness - g.vScaleY * scaleDamping;
      g.vScaleY += aScale * safeDt;
      g.scaleY += g.vScaleY * safeDt;

      // Snap tiny resting residuals cleanly to 0 for crisp static typography
      const isAtRest =
        Math.abs(g.y) < 0.04 &&
        Math.abs(g.vy) < 0.08 &&
        Math.abs(g.rot) < 0.06 &&
        Math.abs(g.vRot) < 0.1 &&
        Math.abs(g.scaleY - 1) < 0.002 &&
        Math.abs(g.vScaleY) < 0.01 &&
        targetY === 0 &&
        targetRot === 0 &&
        targetScaleY === 1;

      if (isAtRest) {
        g.y = 0;
        g.vy = 0;
        g.rot = 0;
        g.vRot = 0;
        g.scaleY = 1;
        g.vScaleY = 0;
        if (g.el.style.transform) {
          g.el.style.transform = '';
        }
      } else {
        const clampedY = clamp(g.y, -7, 8);
        const clampedRot = clamp(g.rot, -16, 16);
        const clampedSy = clamp(g.scaleY, 0.82, 1.15);
        const sx = 1 + (1 - clampedSy) * 0.45;
        g.el.style.transform = `translate3d(0, ${clampedY.toFixed(2)}px, 0) rotate(${clampedRot.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${clampedSy.toFixed(3)})`;
      }
    }

    // 2. Profile Frame / Avatar edge spring response
    if (profileBody) {
      const pb = profileBody;
      let targetY = 0;
      let targetX = 0;
      let targetRot = 0;

      const edgeAnchorPx = pb.leftPx + 4;
      const profileInfluenceRadius = Math.max(pb.widthPx * 0.72, 42);

      // Cheese resting on/against the left edge of the profile frame leans it gently downward on the left
      if (contact.cheeseVisible && contact.cheeseOnGround) {
        const dxCheese = contact.cheesePx - edgeAnchorPx;
        const absDx = Math.abs(dxCheese);
        if (absDx < profileInfluenceRadius) {
          const proximity = 1 - absDx / profileInfluenceRadius;
          targetY += 2.2 * proximity;
          targetRot += -4.2 * proximity; // Left edge dips under cheese weight

          if (contact.cheeseLanded) {
            pb.vy += 42 * proximity;
            pb.vRot -= 64 * proximity;
          } else if (contact.cheeseBounced) {
            pb.vy += 32 * proximity;
            pb.vRot -= 48 * proximity;
          }
        }
      }

      // Mouse bumping or tugging cheese away from the profile edge rocks the frame!
      if (contact.cheeseTugged) {
        const absDx = Math.abs(contact.cheesePx - edgeAnchorPx);
        if (absDx < profileInfluenceRadius + 14) {
          pb.vx -= 44; // Tug pull slightly to the left
          pb.vy -= 30; // Relief bounce upward
          pb.vRot += 82; // Rocking rebound in opposite angle
        }
      }

      if (contact.mouseVisible && contact.mouseAirY < 0.38) {
        const dxMouse = contact.mousePx - edgeAnchorPx;
        const absDx = Math.abs(dxMouse);
        if (absDx < 36) {
          const proximity = 1 - absDx / 36;
          targetX += (mouseDir !== 0 ? mouseDir * 1.8 : 1.2) * proximity;
          targetRot += (mouseDir !== 0 ? mouseDir * 3.2 : -2.2) * proximity;
        }
      }

      const pStiff = 210;
      const pDamp = 15;
      const rStiff = 190;
      const rDamp = 13.5;

      pb.vy += ((targetY - pb.y) * pStiff - pb.vy * pDamp) * safeDt;
      pb.y += pb.vy * safeDt;

      pb.vx += ((targetX - pb.x) * pStiff - pb.vx * pDamp) * safeDt;
      pb.x += pb.vx * safeDt;

      pb.vRot += ((targetRot - pb.rot) * rStiff - pb.vRot * rDamp) * safeDt;
      pb.rot += pb.vRot * safeDt;

      const profileAtRest =
        Math.abs(pb.y) < 0.04 &&
        Math.abs(pb.vy) < 0.08 &&
        Math.abs(pb.x) < 0.04 &&
        Math.abs(pb.vx) < 0.08 &&
        Math.abs(pb.rot) < 0.05 &&
        Math.abs(pb.vRot) < 0.08 &&
        targetY === 0 &&
        targetX === 0 &&
        targetRot === 0;

      if (profileAtRest) {
        pb.y = 0;
        pb.vy = 0;
        pb.x = 0;
        pb.vx = 0;
        pb.rot = 0;
        pb.vRot = 0;
        if (pb.el.style.transform) {
          pb.el.style.transform = '';
        }
      } else {
        const cx = clamp(pb.x, -4, 4);
        const cy = clamp(pb.y, -4, 4.5);
        const cRot = clamp(pb.rot, -7.5, 7.5);
        pb.el.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0) rotate(${cRot.toFixed(2)}deg)`;
      }
    }
  };

  collectAndMeasure();

  return {
    remeasure: collectAndMeasure,
    step,
    resetTransforms,
  };
}
