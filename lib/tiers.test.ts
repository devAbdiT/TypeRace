import { describe, it, expect } from 'vitest';
import { getTier } from './tiers';

describe('getTier', () => {
  it('assigns Bronze below 1000 and Silver starting at 1000', () => {
    expect(getTier(999).name).toBe('Bronze');
    expect(getTier(1000).name).toBe('Silver');
  });

  it('assigns Silver at 1199 and Gold starting at 1200', () => {
    expect(getTier(1199).name).toBe('Silver');
    expect(getTier(1200).name).toBe('Gold');
  });

  it('assigns Platinum at 1400 and Diamond at 1600+', () => {
    expect(getTier(1399).name).toBe('Gold');
    expect(getTier(1400).name).toBe('Platinum');
    expect(getTier(1599).name).toBe('Platinum');
    expect(getTier(1600).name).toBe('Diamond');
    expect(getTier(1600).nextTierAt).toBeNull();
  });
});
