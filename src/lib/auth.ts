import "server-only";
import { cookies, headers } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";
export function sameSecret(a: string, b: string) {
  const aa = Buffer.from(a),
    bb = Buffer.from(b);
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}
function sign(value: string) {
  return createHmac(
    "sha256",
    process.env.SESSION_SECRET || process.env.APP_PASSWORD || "local-only",
  )
    .update(value)
    .digest("hex");
}
export function makeSession() {
  const expiry = String(Date.now() + 7 * 86400000);
  return expiry + "." + sign(expiry);
}
export async function authorized() {
  if (!process.env.APP_PASSWORD) {
    const h = await headers();
    const host = h.get("host") ?? "";
    return (
      process.env.NODE_ENV !== "production" &&
      /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
    );
  }
  const token = (await cookies()).get("sixty-session")?.value ?? "";
  const [expiry, signature] = token.split(".");
  return Boolean(
    expiry &&
    signature &&
    Number(expiry) > Date.now() &&
    sameSecret(sign(expiry), signature),
  );
}
export async function validOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return (
    !origin ||
    origin === new URL(request.url).origin ||
    origin ===
      `${request.headers.get("x-forwarded-proto") || "http"}://${request.headers.get("host")}`
  );
}
