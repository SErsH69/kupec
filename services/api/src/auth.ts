import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';

/**
 * Секрет для подписи JWT. В проде обязателен (иначе рестарт со случайным/другим
 * секретом разлогинивает всех). Локально — стабильный дефолт, одинаковый при любом
 * способе запуска, чтобы токен переживал перезапуск API.
 */
function resolveSecret(): string {
  const s = process.env.JWT_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET не задан. В проде он обязателен — без него токены не переживут рестарт и всех разлогинит.',
    );
  }
  return 'local-dev-secret';
}

const secret = new TextEncoder().encode(resolveSecret());
const ALG = 'HS256';

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** Выпустить JWT на 30 дней с subject = userId. */
export function signToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: ALG })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(secret);
}

/** Проверить JWT, вернуть userId или null. */
export async function verifyToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}
