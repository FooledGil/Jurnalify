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
 * Animates a list of cards subtly on mount, respecting prefers-reduced-motion.
 */
export function animateCardsEntrance(targets: gsap.TweenTarget): void {
  if (isReducedMotionPreferred()) return;
  try {
    gsap.fromTo(
      targets,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.32, stagger: 0.05, ease: 'power2.out', clearProps: 'transform' }
    );
  } catch {
    // Graceful no-op in non-DOM test runners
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
      duration: 0.55,
      ease: 'power2.out',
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
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out', clearProps: 'transform' }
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
      { scale: 1, duration: 0.24, ease: 'back.out(2)', clearProps: 'transform' }
    );
  } catch {
    // no-op
  }
}
