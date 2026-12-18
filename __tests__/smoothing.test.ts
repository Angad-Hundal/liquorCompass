import { HeadingSmoother } from '@/utils/smoothing';
import { shortestDelta } from '@/utils/angles';

describe('HeadingSmoother', () => {
  it('smooths headings across north instead of averaging toward south', () => {
    const smoother = new HeadingSmoother(0.25);
    const outputs = [359, 1, 359, 1, 359, 1, 359, 1].map((value) => smoother.push(value));
    expect(outputs.every((value) => Math.abs(shortestDelta(0, value)) < 5)).toBe(true);
  });

  it('resets before the next sample', () => {
    const smoother = new HeadingSmoother();
    smoother.push(90);
    smoother.reset();
    expect(smoother.push(270)).toBeCloseTo(270, 5);
  });

  it('rejects invalid values', () => {
    const smoother = new HeadingSmoother();
    expect(() => smoother.push(Number.NaN)).toThrow(RangeError);
  });
});
