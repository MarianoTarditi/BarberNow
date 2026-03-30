import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const HASH_PREFIX = "scrypt";
const SCRYPT_PARAMS = {
  N: 16384,
  r: 8,
  p: 1,
  keyLength: 64,
} as const;

function toBase64(value: Buffer) {
  return value.toString("base64");
}

function fromBase64(value: string) {
  return Buffer.from(value, "base64");
}

export function createPasswordHash(password: string) {
  const salt = randomBytes(16);
  const derivedKey = scryptSync(password, salt, SCRYPT_PARAMS.keyLength, {
    N: SCRYPT_PARAMS.N,
    r: SCRYPT_PARAMS.r,
    p: SCRYPT_PARAMS.p,
  });

  return `${HASH_PREFIX}$N=${SCRYPT_PARAMS.N},r=${SCRYPT_PARAMS.r},p=${SCRYPT_PARAMS.p}$${toBase64(salt)}$${toBase64(derivedKey)}`;
}

function parsePasswordHash(passwordHash: string) {
  const [prefix, rawParams, saltBase64, hashBase64] = passwordHash.split("$");

  if (prefix !== HASH_PREFIX || !rawParams || !saltBase64 || !hashBase64) {
    throw new Error("INVALID_PASSWORD_HASH_FORMAT");
  }

  const params = Object.fromEntries(
    rawParams.split(",").map((entry) => {
      const [key, value] = entry.split("=");
      return [key, Number(value)];
    }),
  ) as Record<"N" | "r" | "p", number>;

  return {
    salt: fromBase64(saltBase64),
    hash: fromBase64(hashBase64),
    params,
  };
}

export function verifyPasswordHash(password: string, passwordHash: string) {
  const parsed = parsePasswordHash(passwordHash);
  const candidate = scryptSync(password, parsed.salt, parsed.hash.length, {
    N: parsed.params.N,
    r: parsed.params.r,
    p: parsed.params.p,
  });

  return timingSafeEqual(candidate, parsed.hash);
}

export function createOpaqueSessionToken() {
  return randomBytes(32).toString("base64url");
}

export function hashOpaqueToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
