import { corsOrigins, NodeEnvironment, validateEnvironment } from './environment.js';

const DATABASE_URL = 'postgresql://idiomar:idiomar@localhost:5433/idiomar_dev?schema=public';

describe('validateEnvironment', () => {
  it('applies the defaults and converts strings to the declared types', () => {
    const environment = validateEnvironment({ DATABASE_URL, PORT: '8080' });

    expect(environment).toEqual({
      NODE_ENV: NodeEnvironment.Development,
      PORT: 8080,
      DATABASE_URL,
      CORS_ORIGIN: 'http://localhost:4200',
    });
  });

  it('returns only the declared variables, not the rest of the environment', () => {
    const environment = validateEnvironment({ DATABASE_URL, HOME: '/home/someone', PATH: '/bin' });

    expect(Object.keys(environment).sort()).toEqual([
      'CORS_ORIGIN',
      'DATABASE_URL',
      'NODE_ENV',
      'PORT',
    ]);
  });

  it('refuses to start without DATABASE_URL, naming the variable', () => {
    expect(() => validateEnvironment({})).toThrow(/DATABASE_URL must be a postgresql:\/\//);
  });

  it('lists every invalid variable in one error', () => {
    expect(() =>
      validateEnvironment({ DATABASE_URL: 'mysql://x', NODE_ENV: 'prod', PORT: 'abc' }),
    ).toThrow(/DATABASE_URL[\s\S]*NODE_ENV|NODE_ENV[\s\S]*DATABASE_URL/);
    expect(() => validateEnvironment({ DATABASE_URL, PORT: '70000' })).toThrow(/PORT/);
  });
});

describe('corsOrigins', () => {
  it('splits a comma-separated list and drops blanks', () => {
    expect(corsOrigins('http://localhost:4200, https://staging.idiom.ar ,')).toEqual([
      'http://localhost:4200',
      'https://staging.idiom.ar',
    ]);
  });
});
