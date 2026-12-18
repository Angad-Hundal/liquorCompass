import { nextUnwrapped, relativeAngle, shortestDelta } from '@/utils/angles';

describe('angle helpers', () => {
  it('uses the shortest direction across north', () => {
    expect(shortestDelta(359, 1)).toBe(2);
    expect(shortestDelta(1, 359)).toBe(-2);
    expect(Math.abs(shortestDelta(0, 180))).toBe(180);
  });

  it('unwraps repeated north crossings without large jumps', () => {
    let unwrapped = 350;
    unwrapped = nextUnwrapped(unwrapped, 10);
    expect(unwrapped).toBe(370);
    const crossedBack = nextUnwrapped(unwrapped, 350);
    expect(crossedBack).toBe(350);
    expect(Math.abs(crossedBack - unwrapped)).toBe(20);
  });

  it('keeps relative angles in [0, 360)', () => {
    for (const bearing of [-720, -1, 0, 180, 359, 720]) {
      for (const heading of [-720, -1, 0, 180, 359, 720]) {
        const relative = relativeAngle(bearing, heading);
        expect(relative).toBeGreaterThanOrEqual(0);
        expect(relative).toBeLessThan(360);
      }
    }
    expect(relativeAngle(10, 350)).toBe(20);
  });
});
