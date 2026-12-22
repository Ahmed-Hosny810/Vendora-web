import { beforeEach, describe, expect, it } from 'vitest';
import { readSavedSetup, saveSetup } from '../../../app/core/session/setup-storage';

describe('setup storage', () => {
  beforeEach(() => sessionStorage.clear());

  it('gives back what was saved for the same business', () => {
    saveSetup('t-1', new Set(['branch', 'catalog'] as const));
    expect(readSavedSetup('t-1')).toEqual(new Set(['branch', 'catalog']));
  });

  it('keeps each business apart', () => {
    saveSetup('t-1', new Set(['branch'] as const));
    expect(readSavedSetup('t-2').size).toBe(0);
  });

  it('starts empty with no business, nothing saved, or damaged data', () => {
    expect(readSavedSetup(null).size).toBe(0);
    expect(readSavedSetup('t-1').size).toBe(0);
    sessionStorage.setItem('vendora.setupDone.t-1', '{not json');
    expect(readSavedSetup('t-1').size).toBe(0);
  });

  it('ignores names that are not setup tasks', () => {
    sessionStorage.setItem('vendora.setupDone.t-1', JSON.stringify(['branch', 'hack', 5]));
    expect(readSavedSetup('t-1')).toEqual(new Set(['branch']));
  });
});
