import argon2 from 'argon2';

/**
 * Password hashing for local accounts: Argon2id with the library defaults
 * (64 MiB memory, 3 iterations, parallelism 4), which follow the RFC 9106 recommendations.
 * The parameters and a random salt are stored inside the hash string, so they can be
 * raised later without invalidating existing hashes.
 */
export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

/** False for a wrong password or a malformed hash; never throws for a mismatch. */
export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}
