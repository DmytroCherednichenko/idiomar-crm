import { createValidationPipe, InputValidationException } from '../http/validation.js';
import { IsIanaTimeZone, IsInstant, IsLocalDate, parseInstant } from './validators.js';

describe('parseInstant', () => {
  it.each([
    ['2026-12-11T13:00:00Z', '2026-12-11T13:00:00.000Z'],
    ['2026-12-11T13:00Z', '2026-12-11T13:00:00.000Z'],
    ['2026-12-11T10:00:00-03:00', '2026-12-11T13:00:00.000Z'],
    ['2026-12-11T14:00:00.250+01:00', '2026-12-11T13:00:00.250Z'],
  ])('reads %s as %s', (input, utc) => {
    expect(parseInstant(input)?.toISOString()).toBe(utc);
  });

  it.each([
    '2026-12-11T10:00', // no offset: which 10:00?
    '2026-12-11T10:00:00',
    '2026-12-11',
    '2026-02-30T10:00:00Z', // Date alone would roll this over to 2 March
    '2026-12-11T24:00:00Z',
    '11/12/2026 10:00',
    1765458000000,
  ])('rejects %s', (input) => {
    expect(parseInstant(input)).toBeUndefined();
  });
});

class LessonDto {
  @IsInstant()
  startTime: Date;
}

class SettingsDto {
  @IsIanaTimeZone()
  timezone: string;

  @IsLocalDate()
  from: string;
}

function run(metatype: new () => object, body: unknown) {
  return createValidationPipe().transform(body, { type: 'body', metatype });
}

describe('time decorators with the global validation pipe', () => {
  it('turns an instant into a Date in UTC', async () => {
    const dto = (await run(LessonDto, { startTime: '2026-12-11T10:00:00-03:00' })) as LessonDto;
    expect(dto.startTime).toEqual(new Date('2026-12-11T13:00:00Z'));
  });

  it('rejects an instant without an offset, with a message that shows the format', async () => {
    const error = (await run(LessonDto, { startTime: '2026-12-11T10:00' }).catch(
      (caught: unknown) => caught,
    )) as InputValidationException;

    expect(error.details).toEqual([
      {
        field: 'startTime',
        issue: 'startTime must be an ISO 8601 date-time with an offset, e.g. 2026-12-11T13:00:00Z',
      },
    ]);
  });

  it('accepts a time zone and a local date, and rejects malformed ones', async () => {
    await expect(
      run(SettingsDto, { timezone: 'America/Argentina/Buenos_Aires', from: '2026-12-07' }),
    ).resolves.toBeInstanceOf(SettingsDto);

    const error = (await run(SettingsDto, { timezone: '-03:00', from: '2026-02-30' }).catch(
      (caught: unknown) => caught,
    )) as InputValidationException;
    expect(error.details.map((detail) => detail.field)).toEqual(['timezone', 'from']);
  });
});
