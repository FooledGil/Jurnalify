import gsap from 'gsap';

const REDUCED_MOTION_STORAGE_KEY = 'jurnal_pkl_reduced_motion';

export function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    if (window.localStorage?.getItem?.(REDUCED_MOTION_STORAGE_KEY) === 'true') return true;
  } catch {
    // Ignore unavailable localStorage
  }
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function setReducedMotionPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem?.(REDUCED_MOTION_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore unavailable localStorage
  }
}

export function getReducedMotionSetting(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage?.getItem?.(REDUCED_MOTION_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * GSAP Showcase-inspired staggered section & card entrance (composite transforms + opacity only).
 */
export function animateCardsEntrance(targets: gsap.TweenTarget): void {
  if (isReducedMotionPreferred()) return;
  try {
    gsap.fromTo(
      targets,
      { opacity: 0, y: 12 },
      {
        opacity: 1,
        y: 0,
        duration: 0.34,
        stagger: 0.045,
        ease: 'power3.out',
        clearProps: 'transform,opacity'
      }
    );
  } catch {
    // Graceful no-op in non-DOM test runners
  }
}

/**
 * Staggers `[data-gsap-stagger]` blocks when a workspace route mounts.
 */
export function animatePageEntrance(rootEl: HTMLElement | null): void {
  if (!rootEl || isReducedMotionPreferred()) return;
  try {
    const items = rootEl.querySelectorAll('[data-gsap-stagger]');
    if (!items || items.length === 0) return;
    gsap.fromTo(
      items,
      { opacity: 0, y: 14 },
      {
        opacity: 1,
        y: 0,
        duration: 0.36,
        stagger: 0.055,
        ease: 'power3.out',
        clearProps: 'transform,opacity'
      }
    );
  } catch {
    // no-op
  }
}

/**
 * Smooth horizontal + fade step transition for multi-step wizards (e.g., Complete Registration).
 */
export function animateWizardStep(el: HTMLElement | null, direction: 1 | -1 = 1): void {
  if (!el || isReducedMotionPreferred()) return;
  try {
    gsap.fromTo(
      el,
      { opacity: 0, x: direction * 22 },
      {
        opacity: 1,
        x: 0,
        duration: 0.3,
        ease: 'power3.out',
        clearProps: 'transform,opacity'
      }
    );
  } catch {
    // no-op
  }
}

/**
 * Animates numeric stat counters once per session so page switches stay snappy.
 */
const animatedStatKeys = new Set<string>();

export function animateCounterOnce(
  key: string,
  el: HTMLElement | null,
  targetValue: number,
  suffix = ''
): void {
  if (!el) return;
  if (isReducedMotionPreferred() || animatedStatKeys.has(key)) {
    el.textContent = `${targetValue}${suffix}`;
    return;
  }
  animatedStatKeys.add(key);
  const state = { val: 0 };
  try {
    gsap.to(state, {
      val: targetValue,
      duration: 0.6,
      ease: 'power3.out',
      onUpdate: () => {
        el.textContent = `${Math.round(state.val)}${suffix}`;
      }
    });
  } catch {
    el.textContent = `${targetValue}${suffix}`;
  }
}

export function animatePanelReveal(el: HTMLElement | null): void {
  if (!el || isReducedMotionPreferred()) return;
  try {
    gsap.fromTo(
      el,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.28, ease: 'power3.out', clearProps: 'transform,opacity' }
    );
  } catch {
    // no-op
  }
}

export function animateSaveFeedback(el: HTMLElement | null): void {
  if (!el || isReducedMotionPreferred()) return;
  try {
    gsap.fromTo(
      el,
      { scale: 0.96 },
      { scale: 1, duration: 0.26, ease: 'back.out(2.2)', clearProps: 'transform' }
    );
  } catch {
    // no-op
  }
}

/**
 * Glides the non-blocking onboarding focus frame smoothly from button to button.
 */
export function animateTourSpotlightGlide(
  ringEl: HTMLElement | null,
  targetRect: { top: number; left: number; width: number; height: number }
): void {
  if (!ringEl) return;
  if (isReducedMotionPreferred()) {
    ringEl.style.top = `${targetRect.top}px`;
    ringEl.style.left = `${targetRect.left}px`;
    ringEl.style.width = `${targetRect.width}px`;
    ringEl.style.height = `${targetRect.height}px`;
    return;
  }
  try {
    gsap.to(ringEl, {
      top: targetRect.top,
      left: targetRect.left,
      width: targetRect.width,
      height: targetRect.height,
      duration: 0.36,
      ease: 'power3.inOut'
    });
  } catch {
    // no-op
  }
}

/**
 * Subtle directional pointer bobbing animation next to the targeted onboarding button.
 */
export function startPointerBob(el: HTMLElement | null): gsap.core.Tween | null {
  if (!el || isReducedMotionPreferred()) return null;
  try {
    return gsap.to(el, {
      y: -4,
      duration: 0.8,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut'
    });
  } catch {
    return null;
  }
}
