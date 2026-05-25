import { NextResponse } from "next/server";
import { getSiteSummaries } from "@/lib/db";

export function GET() {
  return NextResponse.json(getSiteSummaries());
}
