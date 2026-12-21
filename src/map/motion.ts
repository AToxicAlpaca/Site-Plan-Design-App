/** True when the user asked the system for less motion (MOT-03): map pans and zooms then jump instead of animating. */
export const reduceMotion = () => typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
