import { describe, expect, it } from 'vitest';
import squares from '../../public/data/squares.json';

describe('sourced public spaces', () => {
  it('preserves the mapped position of Place Goho without inventing an outline', () => {
    const place = squares.items.find(item => item.n === 'Place Goho');
    expect(place?.c).toEqual([2.007552, 7.184438]);
    expect(place).not.toHaveProperty('outline');
  });
  it('retains the closed OSM boundary of Marché Houndjro', () => {
    const place = squares.items.find(item => item.n === 'Marché Houndjro');
    const outline = place?.outline;
    expect(outline?.length).toBe(16);
    expect(outline?.[0]).toEqual([1.991553, 7.181546]);
    expect(outline?.[outline.length - 1]).toEqual(outline?.[0]);
  });
});