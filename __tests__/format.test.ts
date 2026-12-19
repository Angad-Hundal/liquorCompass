import {
  cardinalDirection,
  formatDistance,
  getDirectionHint,
  getDistanceHint,
} from '@/utils/format';

describe('formatDistance', () => {
  it('formats metric boundary values', () => {
    expect(formatDistance(0, 'metric')).toBe('0 m');
    expect(formatDistance(453, 'metric')).toBe('450 m');
    expect(formatDistance(994, 'metric')).toBe('990 m');
    expect(formatDistance(999, 'metric')).toBe('1.0 km');
    expect(formatDistance(1_000, 'metric')).toBe('1.0 km');
    expect(formatDistance(1_240, 'metric')).toBe('1.2 km');
    expect(formatDistance(9_940, 'metric')).toBe('9.9 km');
    expect(formatDistance(9_950, 'metric')).toBe('10 km');
    expect(formatDistance(10_000, 'metric')).toBe('10 km');
    expect(formatDistance(37_200, 'metric')).toBe('37 km');
  });

  it('formats imperial boundary values', () => {
    expect(formatDistance(0, 'imperial')).toBe('0 ft');
    expect(formatDistance(91.44, 'imperial')).toBe('300 ft');
    expect(formatDistance(144.84, 'imperial')).toBe('500 ft'); // 0.09 mi
    expect(formatDistance(160.9344, 'imperial')).toBe('0.1 mi'); // 0.1 mi
    expect(formatDistance(1_126.54, 'imperial')).toBe('0.7 mi');
    expect(formatDistance(5_471.77, 'imperial')).toBe('3.4 mi');
    expect(formatDistance(16_013, 'imperial')).toBe('10 mi'); // ~9.95 mi
    expect(formatDistance(38_624, 'imperial')).toBe('24 mi');
  });
});

describe('cardinalDirection', () => {
  it('maps 22.5 degree bucket edges accurately', () => {
    expect(cardinalDirection(0)).toBe('N');
    expect(cardinalDirection(22.4)).toBe('N');
    expect(cardinalDirection(22.5)).toBe('NE');
    expect(cardinalDirection(67.5)).toBe('E');
    expect(cardinalDirection(112.5)).toBe('SE');
    expect(cardinalDirection(157.5)).toBe('S');
    expect(cardinalDirection(202.5)).toBe('SW');
    expect(cardinalDirection(247.5)).toBe('W');
    expect(cardinalDirection(292.5)).toBe('NW');
    expect(cardinalDirection(337.4)).toBe('NW');
    expect(cardinalDirection(337.5)).toBe('N');
    expect(cardinalDirection(-1)).toBe('N');
  });
});

describe('getDirectionHint', () => {
  it('bins relative angles into direction hints', () => {
    expect(getDirectionHint(0)).toBe('Straight ahead');
    expect(getDirectionHint(10)).toBe('Straight ahead');
    expect(getDirectionHint(350)).toBe('Straight ahead');
    expect(getDirectionHint(25)).toBe('Slightly right');
    expect(getDirectionHint(90)).toBe('Turn right');
    expect(getDirectionHint(180)).toBe('Behind ye, turn around');
    expect(getDirectionHint(200)).toBe('Behind ye, turn around');
    expect(getDirectionHint(270)).toBe('Turn left');
    expect(getDirectionHint(335)).toBe('Slightly left');
  });
});

describe('getDistanceHint', () => {
  it('selects distance copy by threshold', () => {
    expect(getDistanceHint(25_000)).toBe('Quite the voyage. Pack snacks.');
    expect(getDistanceHint(10_000)).toBe('Steady as she goes.');
    expect(getDistanceHint(2_500)).toBe('Getting warmer, matey!');
    expect(getDistanceHint(600)).toBe('Ye be close now!');
    expect(getDistanceHint(120)).toBe('Almost there. Eyes sharp!');
    expect(getDistanceHint(20)).toBe("Ye've arrived!");
  });
});
