import { NextResponse } from "next/server";
import { authorized } from "@/lib/auth";
import { DB_SCHEMA, loadState } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!(await authorized()))
    return NextResponse.json(
      { error: "Sign in to access your challenge." },
      { status: 401 },
    );
  try {
    return NextResponse.json(await loadState());
  } catch (error) {
    console.error(
      "State load failed:",
      error instanceof Error ? error.message : "Database unavailable",
    );
    return NextResponse.json(
      {
        error:
          "Unable to load your challenge. Check the database connection and run npm run db:setup.",
      },
      { status: 503 },
    );
  }
}
