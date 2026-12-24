import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      message: "TaskFlow OAuth callback is not implemented yet",
    },
    //501 means: Not Implemented.
    { status: 501 },
  );
}
