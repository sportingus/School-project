
import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/supabase/student-session";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const studentId = await getStudentSession();

    if (!studentId) {
      return NextResponse.json(
        { success: false, error: "Please log in again." },
        { status: 401 }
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
      homework_description,
      due_date,
    } = body;

    if (
      typeof lesson_date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(lesson_date)
    ) {
      return NextResponse.json(
        { success: false, error: "Please provide a valid lesson date." },
        { status: 400 }
      );
    }

    if (
      subject_id !== null &&
      (typeof subject_id !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subject_id))
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid subject." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: entry, error: entryError } = await admin
      .from("journal_entries")
      .insert({
        student_id: studentId,
        lesson_date,
        subject_id,
        book: book || null,
        pages: pages || null,
        topics_covered: topics_covered || null,
        notes: notes || null,
      })
      .select("id")
      .single();

    if (entryError || !entry) {
      console.error("Journal entry save failed:", entryError?.message);

      return NextResponse.json(
        { success: false, error: "Unable to save your journal entry." },
        { status: 500 }
      );
    }

    if (
      typeof homework_description === "string" &&
      homework_description.trim()
    ) {
      const { error: homeworkError } = await admin
        .from("homework")
        .insert({
          student_id: studentId,
          journal_entry_id: entry.id,
          description: homework_description.trim(),
          due_date: due_date || null,
          completed: false,
        });

      if (homeworkError) {
        console.error("Homework save failed:", homeworkError.message);

        return NextResponse.json(
          {
            success: false,
            error: "Journal saved, but homework could not be saved.",
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      entry: { id: entry.id },
    });
  } catch (error) {
    console.error("Journal save error:", error);

    return NextResponse.json(
      { success: false, error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
