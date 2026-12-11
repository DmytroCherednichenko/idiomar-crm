import { isIanaTimeZone, isLocalDate, localDayRange, localWeekRange, toLocalDate } from './time.js';

const BUENOS_AIRES = 'America/Argentina/Buenos_Aires';
const BERLIN = 'Europe/Berlin';
const HOUR = 3_600_000;

describe('isIanaTimeZone', () => {
  it.each(['UTC', BUENOS_AIRES, BERLIN, 'Asia/Kolkata'])('accepts %s', (zone) => {
    expect(isIanaTimeZone(zone)).toBe(true);
  });

  it.each(['+03:00', 'utc', 'Mars/Olympus_Mons', '', 'GMT-3', 42])('rejects %s', (zone) => {
    expect(isIanaTimeZone(zone)).toBe(false);
  });
});

describe('isLocalDate', () => {
  it('accepts real dates, including 29 February in a leap year', () => {
    expect(isLocalDate('2026-12-11')).toBe(true);
    expect(isLocalDate('2028-02-29')).toBe(true);
  });

  it.each(['2026-02-30', '2027-02-29', '2026-13-01', '2026-1-5', '2026-12-11T00:00:00Z'])(
    'rejects %s',
    (value) => {
      expect(isLocalDate(value)).toBe(false);
    },
  );
});

describe('toLocalDate', () => {
  it('gives the date the user sees, which can differ from the UTC date', () => {
    const lateEvening = new Date('2026-12-12T01:00:00Z'); // 22:00 on the 11th in Buenos Aires
    expect(toLocalDate(lateEvening, 'UTC')).toBe('2026-12-12');
    expect(toLocalDate(lateEvening, BUENOS_AIRES)).toBe('2026-12-11');
  });
});

describe('localDayRange', () => {
  it('covers one local day in Buenos Aires (UTC-3)', () => {
    expect(localDayRange('2026-12-11', BUENOS_AIRES)).toEqual({
      start: new Date('2026-12-11T03:00:00Z'),
      end: new Date('2026-12-12T03:00:00Z'),
    });
  });

  it('is 23 hours long on the day clocks go forward in Berlin', () => {
    const { start, end } = localDayRange('2026-03-29', BERLIN);
    expect(start).toEqual(new Date('2026-03-28T23:00:00Z'));
    expect(end.getTime() - start.getTime()).toBe(23 * HOUR);
  });

  it('is 25 hours long on the day clocks go back in Berlin', () => {
    const { start, end } = localDayRange('2026-10-25', BERLIN);
    expect(end.getTime() - start.getTime()).toBe(25 * HOUR);
  });

  it('rejects an invalid date or time zone', () => {
    expect(() => localDayRange('2026-02-30', BERLIN)).toThrow(RangeError);
    expect(() => localDayRange('2026-12-11', '+03:00')).toThrow(RangeError);
  });
});

describe('localWeekRange', () => {
  it('covers Monday to Sunday of the week that contains the date', () => {
    // Friday 11 December 2026 is in the week of Monday 7 December.
    expect(localWeekRange('2026-12-11', BUENOS_AIRES)).toEqual({
      start: new Date('2026-12-07T03:00:00Z'),
      end: new Date('2026-12-14T03:00:00Z'),
    });
  });

  it('can start weeks on Sunday', () => {
    expect(localWeekRange('2026-12-11', 'UTC', 0).start).toEqual(new Date('2026-12-06T00:00:00Z'));
  });

  it('spans a daylight-saving change', () => {
    const { start, end } = localWeekRange('2026-03-29', BERLIN);
    expect(start).toEqual(new Date('2026-03-22T23:00:00Z'));
    expect(end.getTime() - start.getTime()).toBe(7 * 24 * HOUR - HOUR);
  });
});
