import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { makeSession, sameSecret, validOrigin } from "@/lib/auth";
const attempts = new Map<string, { count: number; reset: number }>();
export async function POST(request: Request) {
  if (!(await validOrigin(request)))
    return NextResponse.json({ error: "Invalid request" }, { status: 403 });
  const key = request.headers.get("x-forwarded-for") ?? "local";
  const prior = attempts.get(key);
  const current =
    prior && prior.reset > Date.now()
      ? prior
      : { count: 0, reset: Date.now() + 60000 };
  if (current.count >= 10)
    return NextResponse.json(
      { error: "Please wait a minute before trying again." },
      { status: 429 },
    );
  current.count++;
  attempts.set(key, current);
  if (attempts.size > 1000)
    for (const [k, v] of attempts) if (v.reset < Date.now()) attempts.delete(k);
  const body = await request.json().catch(() => ({}));
  if (
    !process.env.APP_PASSWORD ||
    typeof body.password !== "string" ||
    !sameSecret(body.password, process.env.APP_PASSWORD)
  )
    return NextResponse.json(
      { error: "That password does not match." },
      { status: 401 },
    );
  (await cookies()).set("sixty-session", makeSession(), {
    httpOnly: true,
    sameSite: "strict",
    secure: new URL(request.url).protocol === "https:",
    path: "/",
    maxAge: 604800,
  });
  attempts.delete(key);
  return NextResponse.json({ ok: true });
}
export async function DELETE(request: Request) {
  if (!(await validOrigin(request)))
    return NextResponse.json({ error: "Invalid request" }, { status: 403 });
  (await cookies()).delete("sixty-session");
  return NextResponse.json({ ok: true });
}
