import { authorized, validOrigin } from "@/lib/auth";
import { addDays, difference, today } from "@/lib/dates";
import { dateSchema } from "@/lib/validation";
import { actionSchema } from "@/lib/growth/validation";
import {
  InputError,
  loadGrowth,
  mutateGrowth,
  ownerTransaction,
} from "@/lib/growth/store";
export async function GET(request: Request) {
  if (!(await authorized()))
    return Response.json({ error: "Please sign in again." }, { status: 401 });
  const q = new URL(request.url).searchParams,
    from = q.get("from") ?? addDays(today(), -35),
    to = q.get("to") ?? today();
  if (
    !dateSchema.safeParse(from).success ||
    !dateSchema.safeParse(to).success ||
    difference(to, from) < 0 ||
    difference(to, from) > 366
  )
    return Response.json(
      { error: "Choose a date range of up to one year." },
      { status: 400 },
    );
  try {
    return Response.json(
      await ownerTransaction((c) => loadGrowth(c, from, to)),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      {
        error:
          "Growth storage unavailable. Run npm run db:growth if this installation has not been upgraded.",
      },
      { status: 503 },
    );
  }
}
export async function POST(request: Request) {
  if (!(await authorized()))
    return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (!(await validOrigin(request)))
    return Response.json({ error: "Invalid origin" }, { status: 403 });
  let parsed;
  try {
    parsed = actionSchema.safeParse(await request.json());
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!parsed.success)
    return Response.json(
      { error: parsed.error.issues.map((i) => i.message).join(". ") },
      { status: 400 },
    );
  try {
    await ownerTransaction((c) => mutateGrowth(c, parsed.data));
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof InputError
            ? e.message
            : "Unable to save. Check linked items and retry.",
      },
      { status: e instanceof InputError ? 400 : 503 },
    );
  }
}
