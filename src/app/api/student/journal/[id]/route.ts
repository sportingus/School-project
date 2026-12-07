
import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/supabase/student-session";
import { createAdminClient } from "@/lib/supabase/admin";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const studentId = await getStudentSession();

    if (!studentId) {
      return NextResponse.json(
        { success: false, error: "Student session expired. Please log in again." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid journal entry ID." },
        { status: 400 }
      );
    }

    const body = await request.json();

    const {
      lesson_date,
      subject_id,
      book,
      pages,
      topics_covered,
      notes,
      homework,
    } = body;

    if (
      typeof lesson_date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(lesson_date) ||
      typeof subject_id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subject_id)
    ) {
      return NextResponse.json(
        { success: false, error: "Please provide a valid date and subject." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: existingEntry, error: existingError } = await admin
      .from("journal_entries")
      .select("id")
      .eq("id", id)
      .eq("student_id", studentId)
      .maybeSingle();

    if (existingError) {
      console.error("Journal lookup failed:", existingError.message);
      return NextResponse.json(
        { success: false, error: "Could not verify journal entry." },
        { status: 500 }
      );
    }

    if (!existingEntry) {
      return NextResponse.json(
        { success: false, error: "Journal entry not found." },
        { status: 404 }
      );
    }

    const { data: subject, error: subjectError } = await admin
      .from("subjects")
      .select("id")
      .eq("id", subject_id)
      .maybeSingle();

    if (subjectError || !subject) {
      return NextResponse.json(
        { success: false, error: "Invalid subject." },
        { status: 400 }
      );
    }

    const { error: updateError } = await admin
      .from("journal_entries")
      .update({
        lesson_date,
        subject_id,
        book: typeof book === "string" ? book : "",
        pages: typeof pages === "string" ? pages : "",
        topics_covered: typeof topics_covered === "string" ? topics_covered : "",
        notes: typeof notes === "string" ? notes : "",
      })
      .eq("id", id)
      .eq("student_id", studentId);

    if (updateError) {
      console.error("Journal update failed:", updateError.message);
      return NextResponse.json(
        { success: false, error: "Could not save journal changes." },
        { status: 500 }
      );
    }

    if (Array.isArray(homework)) {
      for (const item of homework) {
        if (
          typeof item.id !== "string" ||
          typeof item.description !== "string"
        ) {
          continue;
        }

        const { error: homeworkError } = await admin
          .from("homework")
          .update({
            description: item.description,
            due_date: item.due_date || null,
          })
          .eq("id", item.id)
          .eq("student_id", studentId)
          .eq("journal_entry_id", id);

        if (homeworkError) {
          console.error("Homework update failed:", homeworkError.message);
          return NextResponse.json(
            { success: false, error: "Journal saved, but homework could not be updated." },
            { status: 500 }
          );
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Journal PATCH error:", error);

    return NextResponse.json(
      { success: false, error: "An unexpected error occurred while saving." },
      { status: 500 }
    );
  }
}
