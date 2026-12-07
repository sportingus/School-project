
import { NextRequest, NextResponse } from "next/server";
import { getStudentSession } from "@/lib/supabase/student-session";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    // Identify the student through the secure session.
    const studentId = await getStudentSession();

    if (!studentId) {
      return NextResponse.json(
        { error: "Your session has expired. Please sign in again." },
        { status: 401 }
      );
    }

    // Get the homework ID from the URL.
    const { id } = await context.params;

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(id)) {
      return NextResponse.json(
        { error: "Invalid homework ID." },
        { status: 400 }
      );
    }

    // Validate the requested completion status.
    const body = await request.json();

    if (typeof body.completed !== "boolean") {
      return NextResponse.json(
        { error: "Invalid homework completion status." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Update only homework belonging to the logged-in student.
    const { data, error } = await admin
      .from("homework")
      .update({
        completed: body.completed,
      })
      .eq("id", id)
      .eq("student_id", studentId)
      .select("id, completed")
      .maybeSingle();

    if (error) {
      console.error("Homework update failed:", error.message);

      return NextResponse.json(
        { error: "Unable to update homework." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Homework item not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      homework: data,
    });
  } catch (error) {
    console.error("Homework update API error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
