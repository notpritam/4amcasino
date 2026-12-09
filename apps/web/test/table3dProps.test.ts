import { describe, expect, it } from 'vitest';
import {
  blindSeats,
  dealIndex,
  describeAction,
  markerPlacement,
  stackPlacement,
} from '../src/pages/table3d/layout.ts';
import { chipSplit, turnProgress } from '../src/pages/table3d/props.ts';
import { gazeYaw } from '../src/pages/table3d/liveliness.ts';
import { CAMERA_LABELS, CAMERA_VIEWS, nextCameraView } from '../src/pages/table3d/camera.ts';
import { TABLE_A, TABLE_B } from '../src/pages/table3d/tableModel.ts';

describe('what the felt shows', () => {
  it('puts the blinds after the button, and on the button heads-up', () => {
    expect(blindSeats(2, [0, 2, 5, 7])).toEqual({ sb: 5, bb: 7 });
    expect(blindSeats(7, [0, 2, 5, 7])).toEqual({ sb: 0, bb: 2 });
    expect(blindSeats(3, [3, 6])).toEqual({ sb: 3, bb: 6 });
    expect(blindSeats(null, [0, 1])).toEqual({ sb: null, bb: null });
    expect(blindSeats(4, [0, 1])).toEqual({ sb: null, bb: null });
  });

  it('deals the first card to the seat after the button', () => {
    const seats = [0, 2, 5, 7];
    expect(seats.map((seat) => dealIndex(seat, 2, seats))).toEqual([2, 3, 0, 1]);
    expect(dealIndex(4, 2, seats)).toBe(0);
    expect(seats.map((seat) => dealIndex(seat, null, seats))).toEqual([0, 1, 2, 3]);
  });

  it('names the last action for a name tag', () => {
    expect(describeAction({ type: 'raise', amount: 1240 })).toBe('Raise 1,240');
    expect(describeAction({ type: 'bet', amount: 40 })).toBe('Bet 40');
    expect(describeAction({ type: 'check' })).toBe('Check');
    expect(describeAction({ type: 'post' })).toBeUndefined();
    expect(describeAction(undefined)).toBeUndefined();
  });

  it('keeps stacks and markers on the felt, inside the rail', () => {
    for (let seat = 0; seat < 9; seat++)
      for (const point of [
        stackPlacement(seat),
        markerPlacement(seat, 'D'),
        markerPlacement(seat, 'BB'),
      ])
        expect((point.x / TABLE_A) ** 2 + (point.z / TABLE_B) ** 2).toBeLessThan(0.82);
  });

  it('splits a bet into a short, readable pile', () => {
    expect(chipSplit(2000, 20)).toEqual([1, 0, 0, 0]);
    expect(chipSplit(730, 20)).toEqual([0, 1, 2, 1]);
    // never an empty pile, never a tower
    expect(chipSplit(5, 20)).toEqual([0, 0, 0, 1]);
    expect(chipSplit(1_000_000, 20).every((count) => count <= 6)).toBe(true);
  });

  it('runs the turn clock from full to empty', () => {
    expect(turnProgress(30_000, 30_000, 0)).toBe(1);
    expect(turnProgress(30_000, 30_000, 15_000)).toBe(0.5);
    expect(turnProgress(30_000, 30_000, 45_000)).toBe(0);
    expect(turnProgress(null, 30_000, 0)).toBe(1);
    expect(turnProgress(30_000, null, 0)).toBe(1);
  });
});

describe('characters and camera', () => {
  it('turns a head towards the player on the clock without wringing its neck', () => {
    const facingCentre = { x: 0, z: 4, yaw: Math.PI };
    expect(gazeYaw(facingCentre, { x: 0, z: -4 })).toBeCloseTo(0);
    expect(gazeYaw(facingCentre, { x: 4, z: 0 })).toBeLessThan(0);
    expect(gazeYaw(facingCentre, { x: -4, z: 0 })).toBeGreaterThan(0);
    // someone directly behind: clamp rather than spin
    expect(Math.abs(gazeYaw(facingCentre, { x: 0.1, z: 9 }))).toBeLessThanOrEqual(1.05 * 0.85);
  });

  it('steps the one camera button through the views that fit where you are', () => {
    const seated = ['Table'] as (typeof CAMERA_VIEWS)[number][];
    for (let i = 0; i < 5; i++) seated.push(nextCameraView(seated.at(-1)!, false));
    expect(seated).toEqual(['Table', 'POV', 'Close', 'Overhead', 'Side', 'Table']);
    // away from the table the room views come first, and any view leads back in
    expect(nextCameraView('Side', true)).toBe('Lounge');
    expect(nextCameraView('Lounge', true)).toBe('TV');
    expect(nextCameraView('TV', false)).toBe('Table');
    for (const view of CAMERA_VIEWS) expect(CAMERA_LABELS[view]).toBeTruthy();
  });
});
