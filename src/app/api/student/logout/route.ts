
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const SESSION_COOKIE = "student_session";

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get(SESSION_COOKIE)?.value;

    if (token && /^[0-9a-f]{64}$/.test(token)) {
      const tokenHash = createHash("sha256")
        .update(token)
        .digest("hex");

      const admin = createAdminClient();

      const { error } = await admin.rpc("revoke_student_session", {
        p_token_hash: tokenHash,
      });

      if (error) {
        console.error("Student logout failed:", error.message);

        return NextResponse.json(
          { error: "Unable to complete logout." },
          { status: 500 }
        );
      }
    }

    const response = NextResponse.json({ success: true });

    response.cookies.set(SESSION_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: new Date(0),
    });

    return response;
  } catch (error) {
    console.error("Student logout error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
