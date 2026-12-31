/**
 * Keep a document-fixed dock at the visual bottom only for a valid viewport.
 * Safari can report rubber-band scroll positions outside the scrollable range
 * and temporary visual viewport coordinates during a drag. They are not a
 * resize of the physical screen and must not reposition navigation.
 */
export interface MobileDockViewportSample {
  layoutHeight: number;
  visualHeight: number;
  visualTop: number;
  scale: number;
  scrollY: number;
  maxScrollY: number;
  dockBottom: number;
}

export interface MobileDockViewportState {
  offset: number;
  elastic: boolean;
}

const EPSILON = 2;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const initialMobileDockViewportState: MobileDockViewportState = { offset: 0, elastic: false };

export function nextMobileDockState(
  previous: MobileDockViewportState,
  sample: MobileDockViewportSample,
  edgeGesture = false,
): MobileDockViewportState {
  const { layoutHeight, visualHeight, visualTop, scale, scrollY, maxScrollY, dockBottom } = sample;
  if (Object.values(sample).some(value => !Number.isFinite(value)) || layoutHeight <= 0 || visualHeight <= 0) return previous;
  // Let the browser handle pinch-zoom.
  if (Math.abs(scale - 1) > 0.01) return initialMobileDockViewportState;
  const maxCorrection = Math.max(0, layoutHeight - visualHeight);
  const full = maxCorrection <= EPSILON;
  // Safari can alternate out-of-bounds readings and clipped but apparently
  // valid coordinates during the same elastic gesture. Latch the disturbance
  // until the normal full viewport returns or the gesture finishes settling.
  if (edgeGesture || scrollY < -EPSILON || scrollY > maxScrollY + EPSILON ||
      visualTop < -EPSILON || visualTop > maxCorrection + EPSILON) {
    return { offset: full ? 0 : previous.offset, elastic: true };
  }
  if (full) return initialMobileDockViewportState;
  if (previous.elastic) return previous;
  const visualBottom = clamp(visualTop, 0, maxCorrection) + visualHeight;
  // Fixed positioning already anchors to the layout viewport. A legitimate
  // visual viewport shrink can lift the dock only by the missing height.
  // Never accumulate an arbitrary positive or negative correction from scroll.
  return { offset: clamp(previous.offset + dockBottom - visualBottom, 0, maxCorrection), elastic: false };
}
