
import { NextRequest, NextResponse } from "next/server";
import PptxGenJS from "pptxgenjs";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStudentSession } from "@/lib/supabase/student-session";

export const runtime = "nodejs";

type ReviewData = {
  weekSummary: string;
  learningBySubject: string;
  lessonsCovered: string;
  homework: string;
  tests: string;
  achievements: string;
  difficulties: string;
  materials: string;
  nextWeek: string;
};

const sections: {
  key: keyof ReviewData;
  title: string;
  greek: string;
}[] = [
  { key: "weekSummary", title: "My week at school", greek: "Η εβδομάδα μου στο σχολείο" },
  { key: "learningBySubject", title: "What I learned", greek: "Τι έμαθα" },
  { key: "lessonsCovered", title: "My lessons", greek: "Τα μαθήματά μου" },
  { key: "homework", title: "My homework", greek: "Οι εργασίες μου" },
  { key: "tests", title: "Tests and assessments", greek: "Διαγωνίσματα και αξιολογήσεις" },
  { key: "achievements", title: "My achievements", greek: "Τα επιτεύγματά μου" },
  { key: "difficulties", title: "My difficulties", greek: "Οι δυσκολίες μου" },
  { key: "materials", title: "My photos and materials", greek: "Οι φωτογραφίες και το υλικό μου" },
  { key: "nextWeek", title: "My plans for next week", greek: "Τα σχέδιά μου για την επόμενη εβδομάδα" },
];

const BUCKET = "school-materials";
const PPTX_MIME =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";

function isValidMonday(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    date.getUTCDay() === 1
  );
}

function addDays(dateString: string, days: number): string {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function addTextSlide(
  pptx: PptxGenJS,
  title: string,
  greekTitle: string,
  body: string,
) {
  const slide = pptx.addSlide();

  slide.background = { color: "F7F9FC" };

  slide.addText(title, {
    x: 0.65,
    y: 0.45,
    w: 12,
    h: 0.45,
    fontFace: "Aptos Display",
    fontSize: 25,
    bold: true,
    color: "183153",
    margin: 0,
  });

  slide.addText(greekTitle, {
    x: 0.68,
    y: 0.98,
    w: 12,
    h: 0.35,
    fontFace: "Aptos",
    fontSize: 15,
    color: "52708F",
    margin: 0,
  });

  slide.addShape(pptx.ShapeType.line, {
    x: 0.68,
    y: 1.48,
    w: 11.95,
    h: 0,
    line: { color: "B9C9D9", width: 1.2 },
  });

  slide.addText(body || "No information added.", {
    x: 0.85,
    y: 1.85,
    w: 11.55,
    h: 4.9,
    fontFace: "Aptos",
    fontSize: 19,
    color: "263445",
    valign: "top",
    paraSpaceAfter: 12,
    margin: 0.08,
    fit: "shrink",
  });

  slide.addText("My Study Buddy", {
    x: 0.7,
    y: 7.12,
    w: 4,
    h: 0.2,
    fontSize: 9,
    color: "8091A5",
    margin: 0,
  });
}

export async function POST(request: NextRequest) {
  let uploadedFilePath: string | null = null;
  let admin: ReturnType<typeof createAdminClient> | null = null;

  try {
    // Authenticate the child using the server-side session.
    const studentId = await getStudentSession();

    if (!studentId) {
      return NextResponse.json(
        { error: "Student session expired. Please log in again." },
        { status: 401 },
      );
    }

    let body: { weekStart?: unknown };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 },
      );
    }

    const weekStart = body.weekStart;

    if (!isValidMonday(weekStart)) {
      return NextResponse.json(
        { error: "A valid Monday date is required." },
        { status: 400 },
      );
    }

    const weekEnd = addDays(weekStart, 6);
    admin = createAdminClient();

    // Load the authenticated student's profile.
    const { data: student, error: studentError } = await admin
      .from("students")
      .select("id, display_name, preferred_language")
      .eq("id", studentId)
      .single();

    if (studentError || !student) {
      throw new Error(
        `Student lookup failed: ${studentError?.message ?? "No student found"}`,
      );
    }

    // Load the saved weekly review.
    const { data: review, error: reviewError } = await admin
      .from("weekly_reviews")
      .select("id, review_data, approved_by_student, status")
      .eq("student_id", studentId)
      .eq("week_start", weekStart)
      .maybeSingle();

    if (reviewError) {
      throw new Error(`Weekly review lookup failed: ${reviewError.message}`);
    }

    if (!review) {
      return NextResponse.json(
        { error: "Please save your weekly review before generating." },
        { status: 404 },
      );
    }

    if (review.approved_by_student || review.status === "approved") {
      return NextResponse.json(
        { error: "This presentation has already been approved." },
        { status: 403 },
      );
    }

    const reviewData = (review.review_data ?? {}) as Partial<ReviewData>;

    // All nine child reflections are compulsory.
    const missingSections = sections
      .filter(({ key }) => {
        const value = reviewData[key];
        return typeof value !== "string" || value.trim().length === 0;
      })
      .map(({ title }) => title);

    if (missingSections.length > 0) {
      return NextResponse.json(
        {
          error: "Please complete all sections before generating.",
          missingSections,
        },
        { status: 400 },
      );
    }

    // Load the journal entries for the selected week.
    const { data: journalEntries, error: journalError } = await admin
      .from("journal_entries")
      .select("id, lesson_date, subject_id, book, pages, topics_covered, notes")
      .eq("student_id", studentId)
      .gte("lesson_date", weekStart)
      .lte("lesson_date", weekEnd)
      .order("lesson_date", { ascending: true });

    if (journalError) {
      throw new Error(`Journal lookup failed: ${journalError.message}`);
    }

    const entries = journalEntries ?? [];
    const journalIds = entries.map((entry) => entry.id);

    const subjectIds = [
      ...new Set(
        entries
          .map((entry) => entry.subject_id)
          .filter((id): id is string => Boolean(id)),
      ),
    ];

    let subjects: { id: string; name: string }[] = [];

    if (subjectIds.length > 0) {
      const { data, error } = await admin
        .from("subjects")
        .select("id, name")
        .in("id", subjectIds);

      if (error) {
        throw new Error(`Subject lookup failed: ${error.message}`);
      }

      subjects = data ?? [];
    }

    const subjectName = (id: string | null) =>
      subjects.find((subject) => subject.id === id)?.name ?? "Other";

    // Load homework and select assignments relevant to this week.
    const { data: allHomework, error: homeworkError } = await admin
      .from("homework")
      .select("id, journal_entry_id, description, due_date, completed")
      .eq("student_id", studentId);

    if (homeworkError) {
      throw new Error(`Homework lookup failed: ${homeworkError.message}`);
    }

    const homework = (allHomework ?? []).filter((item) => {
      const dueThisWeek =
        item.due_date &&
        item.due_date >= weekStart &&
        item.due_date <= weekEnd;

      const linkedToThisWeek =
        item.journal_entry_id &&
        journalIds.includes(item.journal_entry_id);

      return dueThisWeek || linkedToThisWeek;
    });

    // Load test attempts submitted during the week.
    const { data: attempts, error: attemptsError } = await admin
      .from("test_attempts")
      .select("id, test_id, score, max_score, submitted_at")
      .eq("student_id", studentId)
      .gte("submitted_at", `${weekStart}T00:00:00.000Z`)
      .lt("submitted_at", `${addDays(weekEnd, 1)}T00:00:00.000Z`)
      .order("submitted_at", { ascending: true });

    if (attemptsError) {
      throw new Error(`Test attempts lookup failed: ${attemptsError.message}`);
    }

    const testIds = [
      ...new Set((attempts ?? []).map((item) => item.test_id)),
    ];

    let tests: {
      id: string;
      title: string;
      subject_id: string | null;
    }[] = [];

    if (testIds.length > 0) {
      const { data, error } = await admin
        .from("tests")
        .select("id, title, subject_id")
        .in("id", testIds);

      if (error) {
        throw new Error(`Tests lookup failed: ${error.message}`);
      }

      tests = data ?? [];
    }

    // Load attachment names for the week's journal entries.
    let attachments: {
      id: string;
      journal_entry_id: string;
      file_name: string;
      mime_type: string;
    }[] = [];

    if (journalIds.length > 0) {
      const { data, error } = await admin
        .from("journal_attachments")
        .select("id, journal_entry_id, file_name, mime_type")
        .eq("student_id", studentId)
        .in("journal_entry_id", journalIds);

      if (error) {
        throw new Error(`Attachments lookup failed: ${error.message}`);
      }

      attachments = data ?? [];
    }

    // Create the PowerPoint.
    const pptx = new PptxGenJS();

    pptx.layout = "LAYOUT_WIDE";
    pptx.author = "My Study Buddy";
    pptx.subject = "Weekly school review";
    pptx.title = `${student.display_name} - Weekly School Review`;
    pptx.company = "My Study Buddy";

    // Cover slide.
    const cover = pptx.addSlide();
    cover.background = { color: "183153" };

    cover.addText("MY WEEK AT SCHOOL", {
      x: 0.9,
      y: 1.5,
      w: 11.5,
      h: 0.8,
      fontFace: "Aptos Display",
      fontSize: 34,
      bold: true,
      color: "FFFFFF",
      align: "center",
      margin: 0,
    });

    cover.addText("Η ΕΒΔΟΜΑΔΑ ΜΟΥ ΣΤΟ ΣΧΟΛΕΙΟ", {
      x: 0.9,
      y: 2.45,
      w: 11.5,
      h: 0.5,
      fontSize: 22,
      color: "D8E7F5",
      align: "center",
      margin: 0,
    });

    cover.addText(student.display_name, {
      x: 1,
      y: 3.65,
      w: 11.3,
      h: 0.55,
      fontSize: 25,
      bold: true,
      color: "FFFFFF",
      align: "center",
      margin: 0,
    });

    cover.addText(`${weekStart} — ${weekEnd}`, {
      x: 1,
      y: 4.35,
      w: 11.3,
      h: 0.35,
      fontSize: 16,
      color: "D8E7F5",
      align: "center",
      margin: 0,
    });

    cover.addText("My Study Buddy", {
      x: 1,
      y: 6.8,
      w: 11.3,
      h: 0.3,
      fontSize: 12,
      color: "D8E7F5",
      align: "center",
      margin: 0,
    });

    // Child's own reflections.
    for (const section of sections) {
      addTextSlide(
        pptx,
        section.title,
        section.greek,
        reviewData[section.key]!.trim(),
      );
    }

    // Journal summary.
    const journalText = entries.length
      ? entries
          .map((entry) =>
            [
              `${entry.lesson_date} — ${subjectName(entry.subject_id)}`,
              entry.book ? `Book: ${entry.book}` : "",
              entry.pages ? `Pages: ${entry.pages}` : "",
              entry.topics_covered ? `Topics: ${entry.topics_covered}` : "",
              entry.notes ? `Notes: ${entry.notes}` : "",
            ]
              .filter(Boolean)
              .join("\n"),
          )
          .join("\n\n")
      : "No journal entries recorded for this week.";

    addTextSlide(
      pptx,
      "Our school week",
      "Η σχολική μας εβδομάδα",
      journalText,
    );

    // Homework summary.
    const homeworkText = homework.length
      ? homework
          .map(
            (item) =>
              `${item.completed ? "[Completed]" : "[Outstanding]"} ${item.description}` +
              (item.due_date ? ` — Due: ${item.due_date}` : ""),
          )
          .join("\n\n")
      : "No homework recorded for this week.";

    addTextSlide(
      pptx,
      "Homework overview",
      "Επισκόπηση εργασιών",
      homeworkText,
    );

    // Test results.
    const testsText = (attempts ?? []).length
      ? (attempts ?? [])
          .map((attempt) => {
            const test = tests.find((item) => item.id === attempt.test_id);
            const subject = test?.subject_id
              ? subjectName(test.subject_id)
              : "";

            return [
              test?.title ?? "Test",
              subject,
              attempt.score !== null && attempt.max_score !== null
                ? `Score: ${attempt.score}/${attempt.max_score}`
                : "Score not available",
            ]
              .filter(Boolean)
              .join(" — ");
          })
          .join("\n\n")
      : "No test attempts recorded for this week.";

    addTextSlide(
      pptx,
      "Tests and results",
      "Διαγωνίσματα και αποτελέσματα",
      testsText,
    );

    // Attachment names.
    const attachmentText = attachments.length
      ? attachments.map((item) => item.file_name).join("\n")
      : "No photos or attachments recorded in the journal this week.";

    addTextSlide(
      pptx,
      "Photos and learning materials",
      "Φωτογραφίες και εκπαιδευτικό υλικό",
      attachmentText,
    );

    // Generate the file in memory.
    const output = await pptx.write({
      outputType: "nodebuffer",
    });

    const fileBuffer = Buffer.from(output as Uint8Array);

    const filePath =
      `${studentId}/weekly-reviews/${weekStart}/weekly-review-${randomUUID()}.pptx`;

    // Upload to the private Supabase bucket.
    const { error: uploadError } = await admin.storage
      .from(BUCKET)
      .upload(filePath, fileBuffer, {
        contentType: PPTX_MIME,
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`PowerPoint Storage upload failed: ${uploadError.message}`);
    }

    uploadedFilePath = filePath;

    // Mark as ready for child review, not parent approval.
    const { error: updateError } = await admin
      .from("weekly_reviews")
      .update({
        presentation_path: filePath,
        status: "ready_for_student_review",
      })
      .eq("id", review.id)
      .eq("student_id", studentId);

    if (updateError) {
      throw new Error(`Weekly review update failed: ${updateError.message}`);
    }

    // Return the PowerPoint as a download.
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": PPTX_MIME,
        "Content-Disposition":
          `attachment; filename="weekly-review-${weekStart}.pptx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Weekly presentation generation failed:", error);

    // Remove an uploaded file if a later step failed.
    if (uploadedFilePath && admin) {
      const { error: cleanupError } = await admin.storage
        .from(BUCKET)
        .remove([uploadedFilePath]);

      if (cleanupError) {
        console.error("Presentation cleanup failed:", cleanupError.message);
      }
    }

    const details =
      error instanceof Error ? error.message : String(error);

    return NextResponse.json(
      {
        error: "The presentation could not be generated.",
        details:
          process.env.NODE_ENV === "development"
            ? details
            : "Please try again later.",
      },
      { status: 500 },
    );
  }
}
