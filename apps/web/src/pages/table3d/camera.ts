import { loungeSeat } from '@4am/shared';

export const CAMERA_VIEWS = ['Table', 'POV', 'Overhead', 'Side', 'Close', 'Lounge', 'TV'] as const;
export type CameraView = (typeof CAMERA_VIEWS)[number];
/** Short names for the one camera button. */
export const CAMERA_LABELS: Record<CameraView, string> = {
  Table: 'Seat',
  POV: 'POV',
  Overhead: 'Top',
  Side: 'Side',
  Close: 'Close',
  Lounge: 'Room',
  TV: 'TV',
};
const SEATED_ORDER: readonly CameraView[] = ['Table', 'POV', 'Close', 'Overhead', 'Side'];
const AWAY_ORDER: readonly CameraView[] = ['Lounge', 'TV', 'Table', 'POV', 'Overhead'];

/** The camera button steps through the views that make sense from where you are. */
export function nextCameraView(current: CameraView, away: boolean): CameraView {
  const order = away ? AWAY_ORDER : SEATED_ORDER;
  return order[(order.indexOf(current) + 1) % order.length] ?? 'Table';
}
type Point3 = [number, number, number];
type CameraPreset = { pos: Point3; look: Point3 };

export function isSeatCamera(view: CameraView) {
  return view === 'Table' || view === 'POV' || view === 'Close' || view === 'Overhead';
}

/** Turn the camera towards the viewer's physical seat; never rotate the shared room. */
export function cameraPresetFor(view: CameraView, seat: number | null): CameraPreset {
  const seat0 = loungeSeat(0);
  const presets: Record<CameraView, CameraPreset> = {
    Table: { pos: [0, 6.5, 10.8], look: [0, 0.7, 0] },
    POV: { pos: [0, 1.94, seat0.z - 0.16], look: [0, 1.15, 0] },
    Overhead: { pos: [0, 15, 0.01], look: [0, 1, 0] },
    Side: { pos: [10.8, 3.8, 7.6], look: [0, 1.45, -1.0] },
    Close: { pos: [0, 3.3, 6.6], look: [0, 1.12, 0] },
    Lounge: { pos: [11, 10, 17], look: [0, 1, 0] },
    TV: { pos: [0, 3.4, -2.5], look: [0, 2.9, -8.3] },
  };
  const preset = presets[view];
  if (!isSeatCamera(view) || seat === null || !Number.isInteger(seat) || seat < 0 || seat > 8)
    return preset;
  const point = loungeSeat(seat);
  const length = Math.hypot(point.x, point.z);
  if (view === 'POV') {
    // First-person seated eye height (2.02) slightly forward past the brow looking across the felt.
    const radius = Math.max(0.5, length - 0.16);
    return {
      pos: [(point.x / length) * radius, preset.pos[1], (point.z / length) * radius],
      look: preset.look,
    };
  }
  // The long sides of the ellipse put the viewer farther from the felt centre.
  // Preserve the clearance behind their chair when looking across the table.
  const radius = preset.pos[2] + (view === 'Overhead' ? 0 : length - seat0.z);
  return {
    pos: [(point.x / length) * radius, preset.pos[1], (point.z / length) * radius],
    look: preset.look,
  };
}
