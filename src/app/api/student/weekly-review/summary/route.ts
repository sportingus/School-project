
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStudentSession } from "@/lib/supabase/student-session";

export const dynamic = "force-dynamic";

function isValidDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function addDays(dateString: string, days: number): string {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  try {
    // Identify the logged-in student from the secure session.
    const studentId = await getStudentSession();

    if (!studentId) {
      return NextResponse.json(
        { error: "Student session expired. Please log in again." },
        { status: 401 }
      );
    }

    // Read the requested Monday.
    const { searchParams } = new URL(request.url);
    const weekStart = searchParams.get("weekStart");

    if (!isValidDate(weekStart)) {
      return NextResponse.json(
        { error: "A valid weekStart date is required (YYYY-MM-DD)." },
        { status: 400 }
      );
    }

    const weekEnd = addDays(weekStart, 7);
    const admin = createAdminClient();

    // Retrieve journal entries for the selected week.
    const { data: journalEntries, error: journalError } = await admin
      .from("journal_entries")
      .select(`
        id,
        lesson_date,
        book,
        pages,
        topics_covered,
        notes,
        photo_path,
        subject_id,
        subjects(name),
        journal_attachments(
          id,
          file_name,
          mime_type,
          file_size,
          created_at
        )
      `)
      .eq("student_id", studentId)
      .gte("lesson_date", weekStart)
      .lt("lesson_date", weekEnd)
      .order("lesson_date");

    if (journalError) {
      console.error("Weekly journal retrieval failed:", journalError.message);

      return NextResponse.json(
        { error: "Could not retrieve weekly journal entries." },
        { status: 500 }
      );
    }

    // Retrieve homework due during the selected week.
    const { data: homework, error: homeworkError } = await admin
      .from("homework")
      .select(`
        id,
        journal_entry_id,
        description,
        due_date,
        completed,
        created_at
      `)
      .eq("student_id", studentId)
      .gte("due_date", weekStart)
      .lt("due_date", weekEnd)
      .order("due_date");

    if (homeworkError) {
      console.error("Weekly homework retrieval failed:", homeworkError.message);

      return NextResponse.json(
        { error: "Could not retrieve weekly homework." },
        { status: 500 }
      );
    }

    // Retrieve test attempts submitted during the selected week.
    const { data: testAttempts, error: attemptsError } = await admin
      .from("test_attempts")
      .select(`
        id,
        test_id,
        score,
        max_score,
        feedback,
        submitted_at,
        tests!test_attempts_test_student_fkey(
          id,
          title,
          language,
          subject_id,
          subjects(name)
        )
      `)
      .eq("student_id", studentId)
      .gte("submitted_at", `${weekStart}T00:00:00.000Z`)
      .lt("submitted_at", `${weekEnd}T00:00:00.000Z`)
      .order("submitted_at");

    if (attemptsError) {
      console.error("Weekly test retrieval failed:", attemptsError.message);

      return NextResponse.json(
        { error: "Could not retrieve weekly test results." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      period: {
        weekStart,
        weekEnd: addDays(weekStart, 6),
      },
      summary: {
        journalEntries: journalEntries ?? [],
        homework: homework ?? [],
        testAttempts: testAttempts ?? [],
      },
      totals: {
        journalEntries: journalEntries?.length ?? 0,
        homework: homework?.length ?? 0,
        completedHomework:
          homework?.filter((item) => item.completed === true).length ?? 0,
        outstandingHomework:
          homework?.filter((item) => item.completed !== true).length ?? 0,
        tests: testAttempts?.length ?? 0,
      },
    });
  } catch (error) {
    console.error("Weekly summary API error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred while preparing the weekly summary." },
      { status: 500 }
    );
  }
}
