/** Touch devices (including tablets) and narrow windows use smaller ambient effects. */
export const COMPACT_EFFECTS = '(pointer: coarse), (max-width: 767px)'
export const compactEffects = () => window.matchMedia(COMPACT_EFFECTS).matches
