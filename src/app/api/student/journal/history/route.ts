
import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/supabase/student-session";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const studentId = await getStudentSession();

    if (!studentId) {
      return NextResponse.json(
        { error: "Your session has expired. Please sign in again." },
        { status: 401 }
      );
    }

    const admin = createAdminClient();

    const { data, error } = await admin
      .from("journal_entries")
      .select(`
        id,
        lesson_date,
        book,
        pages,
        topics_covered,
        notes,
        created_at,
        subjects (
          id,
          name,
          language
        ),
        homework (
          id,
          description,
          due_date,
          completed
        ),
        journal_attachments (
          id,
          file_name,
          mime_type,
          file_size,
          created_at
        )
      `)
      .eq("student_id", studentId)
      .order("lesson_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Journal history retrieval failed:", error.message);

      return NextResponse.json(
        { error: "Unable to load your journal history." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      entries: data ?? [],
    });
  } catch (error) {
    console.error("Journal history API error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
