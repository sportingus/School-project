
import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const SESSION_COOKIE = "student_session";
const SESSION_DURATION_HOURS = 12;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const studentId = body.studentId;
    const pin = body.pin;

    if (
      typeof studentId !== "string" ||
      typeof pin !== "string" ||
      !/^\d{6}$/.test(pin)
    ) {
      return NextResponse.json(
        { error: "Please select a student and enter a six-digit PIN." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: result, error: verifyError } = await admin.rpc(
      "authenticate_student_pin",
      {
        p_student_id: studentId,
        p_pin: pin,
      }
    );

    if (verifyError) {
      console.error("Student authentication failed:", verifyError.message);
      return NextResponse.json(
        { error: "Unable to verify PIN. Please try again." },
        { status: 500 }
      );
    }

    if (result?.locked === true) {
      return NextResponse.json(
        { error: "Too many incorrect attempts. Please try again in 15 minutes." },
        { status: 429 }
      );
    }

    if (result?.success !== true) {
      return NextResponse.json(
        { error: "Incorrect PIN." },
        { status: 401 }
      );
    }

    const token = randomBytes(32).toString("hex");
    const tokenHash = hashToken(token);

    const expiresAt = new Date(
      Date.now() + SESSION_DURATION_HOURS * 60 * 60 * 1000
    ).toISOString();

    const { data: sessionCreated, error: sessionError } = await admin.rpc(
      "create_student_session",
      {
        p_student_id: studentId,
        p_token_hash: tokenHash,
        p_expires_at: expiresAt,
      }
    );

    if (sessionError || sessionCreated !== true) {
      console.error("Student session creation failed:", sessionError?.message);
      return NextResponse.json(
        { error: "Unable to create student session." },
        { status: 500 }
      );
    }

    const response = NextResponse.json({ success: true });

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: new Date(expiresAt),
    });

    return response;
  } catch (error) {
    console.error("Student login error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
