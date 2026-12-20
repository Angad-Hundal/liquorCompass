import { COPY } from '@/constants/copy';

describe('Phase 6 compliance copy', () => {
  test('responsible-use message is present on key gates', () => {
    expect(COPY.responsibleUse).toBe(
      'Please drink responsibly. Never drink and drive.',
    );
  });

  test('age gate and driving copy avoid prohibited drinking language', () => {
    const copy = JSON.stringify(COPY).toLowerCase();
    for (const forbidden of [
      'chug',
      'binge',
      'get wasted',
      'get drunk',
      'cheap booze',
      'all night',
    ]) {
      expect(copy).not.toContain(forbidden);
    }
  });

  test('data accuracy disclaimer is visible', () => {
    expect(COPY.dataAccuracyDisclaimer).toContain('Google Maps');
    expect(COPY.dataAccuracyDisclaimer).toContain('out of date');
  });
});
