import { createHash, timingSafeEqual } from "node:crypto";

function digest(value: string) {
  return createHash("sha256").update(value, "utf8").digest();
}

export function hasValidCronAuthorization(
  authorization: string | null,
  secret: string,
) {
  if (!authorization?.startsWith("Bearer ")) return false;
  const token = authorization.slice("Bearer ".length);
  if (!token || token !== token.trim()) return false;
  return timingSafeEqual(digest(token), digest(secret));
}
