
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStudentSession } from "@/lib/supabase/student-session";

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

export async function GET(request: Request) {
  try {
    const studentId = await getStudentSession();

    if (!studentId) {
      return NextResponse.json(
        { error: "Student session expired. Please log in again." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const weekStart = searchParams.get("weekStart");

    if (!isValidDate(weekStart)) {
      return NextResponse.json(
        { error: "A valid weekStart date is required (YYYY-MM-DD)." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data, error } = await admin
      .from("weekly_reviews")
      .select("*")
      .eq("student_id", studentId)
      .eq("week_start", weekStart)
      .maybeSingle();

    if (error) {
      console.error("Weekly review retrieval failed:", error.message);

      return NextResponse.json(
        { error: "Could not retrieve the weekly review." },
        { status: 500 }
      );
    }

    return NextResponse.json({ review: data });
  } catch (error) {
    console.error("Weekly review GET error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const studentId = await getStudentSession();

    if (!studentId) {
      return NextResponse.json(
        { error: "Student session expired. Please log in again." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const weekStart = body.weekStart;
    const reviewData = body.reviewData;

    if (!isValidDate(weekStart)) {
      return NextResponse.json(
        { error: "A valid weekStart date is required (YYYY-MM-DD)." },
        { status: 400 }
      );
    }

    if (
      !reviewData ||
      typeof reviewData !== "object" ||
      Array.isArray(reviewData)
    ) {
      return NextResponse.json(
        { error: "Review data must be a valid object." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: existingReview, error: lookupError } = await admin
      .from("weekly_reviews")
      .select("id, approved_by_student")
      .eq("student_id", studentId)
      .eq("week_start", weekStart)
      .maybeSingle();

    if (lookupError) {
      console.error("Weekly review lookup failed:", lookupError.message);

      return NextResponse.json(
        { error: "Could not check the existing review." },
        { status: 500 }
      );
    }

    if (existingReview?.approved_by_student) {
      return NextResponse.json(
        { error: "This review has already been approved and cannot be edited." },
        { status: 403 }
      );
    }

    const { data, error } = await admin
      .from("weekly_reviews")
      .upsert(
        {
          student_id: studentId,
          week_start: weekStart,
          review_data: reviewData,
        },
        { onConflict: "student_id,week_start" }
      )
      .select("*")
      .single();

    if (error) {
      console.error("Weekly review save failed:", error.message);

      return NextResponse.json(
        { error: "Could not save the weekly review." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      review: data,
    });
  } catch (error) {
    console.error("Weekly review PUT error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
