import { NextResponse } from "next/server";
import { getSiteSummaries } from "@/lib/db";

export async function GET() {
  return NextResponse.json(await getSiteSummaries());
}
