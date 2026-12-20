import { SpeedGateMachine } from '@/utils/speedGate';

describe('SpeedGateMachine', () => {
  test('requires sustained speed before pausing', () => {
    const gate = new SpeedGateMachine(4.2, 5_000, 10_000);

    expect(gate.update(5, 0).isPaused).toBe(false);
    expect(gate.update(5, 4_999).isPaused).toBe(false);
    expect(gate.update(5, 5_000).isPaused).toBe(true);
  });

  test('passenger override pauses only while active', () => {
    const gate = new SpeedGateMachine(4.2, 5_000, 10_000);
    gate.update(5, 0);
    gate.update(5, 5_000);

    expect(gate.update(5, 5_001, 10_000).isPaused).toBe(false);
    expect(gate.update(5, 10_001, 10_000).isPaused).toBe(true);
  });

  test('requires sustained slow speed before auto-resuming', () => {
    const gate = new SpeedGateMachine(4.2, 5_000, 10_000);
    gate.update(5, 0);
    gate.update(5, 5_000);

    expect(gate.update(2, 5_001).isPaused).toBe(true);
    expect(gate.update(2, 15_001).isPaused).toBe(false);
  });

  test('unknown speed does not trigger driving', () => {
    const gate = new SpeedGateMachine();
    expect(gate.update(null, 0).isPaused).toBe(false);
    expect(gate.update(-1, 1_000).isPaused).toBe(false);
    expect(gate.update(Number.NaN, 2_000).isPaused).toBe(false);
  });
});
