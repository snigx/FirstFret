import { NextResponse } from "next/server";
import { destroyCurrentSession } from "@/lib/auth";

export async function POST() {
  try {
    await destroyCurrentSession();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Logout failed:", err);
    return NextResponse.json(
      { error: "Unable to complete logout." },
      { status: 500 }
    );
  }
}
