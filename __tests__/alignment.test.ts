import {
  accelerationMagnitude,
  isWithinAlignment,
  ShakeDetector,
} from '@/utils/alignment';

describe('isWithinAlignment', () => {
  it('enters strictly below 5 degrees and exits strictly above 8 degrees', () => {
    expect(isWithinAlignment(false, 0)).toBe(true);
    expect(isWithinAlignment(false, 4.9)).toBe(true);
    expect(isWithinAlignment(false, 355.2)).toBe(true);
    expect(isWithinAlignment(false, 5)).toBe(false);
    expect(isWithinAlignment(false, 355)).toBe(false);

    expect(isWithinAlignment(true, 6)).toBe(true);
    expect(isWithinAlignment(true, 8)).toBe(true);
    expect(isWithinAlignment(true, 352)).toBe(true);
    expect(isWithinAlignment(true, 8.1)).toBe(false);
    expect(isWithinAlignment(true, 351.9)).toBe(false);
  });
});

describe('ShakeDetector', () => {
  it('computes 3D acceleration magnitude', () => {
    expect(accelerationMagnitude(0, 0, 1)).toBeCloseTo(1, 5);
    expect(accelerationMagnitude(1, 2, 2)).toBeCloseTo(3, 5);
  });

  it('triggers on two spikes above threshold within 600 ms and respects cooldown', () => {
    const detector = new ShakeDetector(1.8, 600, 10_000);
    expect(detector.sample(1.2, 1_000)).toBe(false);
    expect(detector.sample(2.0, 1_100)).toBe(false);
    // Too close to the first spike (same burst)
    expect(detector.sample(2.1, 1_150)).toBe(false);
    // Second distinct spike within 600 ms triggers
    expect(detector.sample(2.1, 1_300)).toBe(true);
    // Cooldown suppresses repeated triggers
    expect(detector.sample(2.5, 2_000)).toBe(false);
    expect(detector.sample(2.5, 2_300)).toBe(false);
    // After 10 s cooldown, can trigger again
    expect(detector.sample(2.0, 11_400)).toBe(false);
    expect(detector.sample(2.0, 11_650)).toBe(true);
  });

  it('ignores spikes separated by more than the window', () => {
    const detector = new ShakeDetector(1.8, 600, 10_000);
    expect(detector.sample(2.0, 1_000)).toBe(false);
    expect(detector.sample(2.0, 1_700)).toBe(false);
    // 1_700 becomes the new first spike; 2_000 triggers
    expect(detector.sample(2.0, 2_000)).toBe(true);
  });
});
