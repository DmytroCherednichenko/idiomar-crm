import { validateEnv } from './env.validation.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5433/db',
  JWT_SECRET: 'x'.repeat(32),
  REGISTRATION_MODE: 'code',
  REGISTRATION_CODE: 'tutor-pilot-2027',
};

describe('validateEnv', () => {
  it('applies defaults', () => {
    const env = validateEnv(base);
    expect(env.PORT).toBe(3000);
    expect(env.CORS_ORIGIN).toBe('http://localhost:4200');
    expect(env.JWT_EXPIRES_IN_SECONDS).toBe(3600);
  });

  it('coerces PORT from a string', () => {
    expect(validateEnv({ ...base, PORT: '4000' }).PORT).toBe(4000);
  });

  it('rejects a short JWT secret', () => {
    expect(() => validateEnv({ ...base, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });

  it('requires a registration code in "code" mode', () => {
    const { REGISTRATION_CODE: _omit, ...withoutCode } = base;
    expect(() => validateEnv(withoutCode)).toThrow(/REGISTRATION_CODE/);
  });

  it('does not require a registration code in "open" mode', () => {
    const { REGISTRATION_CODE: _omit, ...withoutCode } = base;
    expect(validateEnv({ ...withoutCode, REGISTRATION_MODE: 'open' }).REGISTRATION_MODE).toBe(
      'open',
    );
  });

  it('lists every problem at once', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL[\s\S]*JWT_SECRET/);
  });
});
