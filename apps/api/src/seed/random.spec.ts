import { Random } from './random.js';

describe('Random', () => {
  it('repeats the same stream for the same label', () => {
    const a = new Random('x');
    const b = new Random('x');
    expect(Array.from({ length: 5 }, () => a.next())).toEqual(
      Array.from({ length: 5 }, () => b.next()),
    );
  });

  it('forks independently of how much the parent has drawn', () => {
    const a = new Random('x');
    const b = new Random('x');
    a.next();
    expect(a.fork('child').uuid()).toBe(b.fork('child').uuid());
  });

  it('produces version 4 UUIDs that do not repeat across many forks', () => {
    const root = new Random('ids');
    const ids = new Set<string>();
    for (let f = 0; f < 1000; f++) {
      const rng = root.fork(`f${f}`);
      for (let i = 0; i < 200; i++) ids.add(rng.uuid());
    }
    expect(ids.size).toBe(200_000);
    expect([...ids][0]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('keeps int() within its inclusive bounds', () => {
    const rng = new Random('bounds');
    const values = new Set(Array.from({ length: 1000 }, () => rng.int(1, 3)));
    expect([...values].sort((a, b) => a - b)).toEqual([1, 2, 3]);
  });
});
