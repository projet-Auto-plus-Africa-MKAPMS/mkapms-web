/** The installed MAIN home owns video playback. Its ordinary menu offers
 * the same accessible control, away from the video. No other screen uses it. */
type MotionControl = { label: string; toggle: () => void };
let control: MotionControl | null = null;
const listeners = new Set<() => void>();
export const getMainHomeMotion = () => control;
export function subscribeMainHomeMotion(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function publishMainHomeMotion(next: MotionControl | null) {
  control = next;
  listeners.forEach(listener => listener());
}
