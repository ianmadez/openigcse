import { NextResponse } from "next/server";

import { sendPeriodReminders } from "@/lib/push/period-reminders";

export const dynamic = "force-dynamic";

/** Called every five minutes by the Vercel schedule in vercel.json. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  const result = await sendPeriodReminders();
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}
