
import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/supabase/student-session";
import { createAdminClient } from "@/lib/supabase/admin";

import StudentLogoutButton from "@/components/StudentLogoutButton";
import StudentTimetable from "@/components/StudentTimetable";
import StudentJournal from "@/components/StudentJournal";
import StudentJournalHistory from "@/components/StudentJournalHistory";
import StudentWeeklyReview from "@/components/StudentWeeklyReview";

export const dynamic = "force-dynamic";

type LessonRow = {
  id: string;
  student_id: string;
  day_of_week: number;
  lesson_number: number;
  start_time: string;
  end_time: string;
  subject_id: string | null;
  subjects:
    | { name: string }
    | { name: string }[]
    | null;
};

type ScheduleEventRow = {
  id: string;
  student_id: string;
  day_of_week: number;
  event_type: "break" | "free_period";
  period_number: number | null;
  start_time: string;
  end_time: string;
};

type SubjectRow = {
  id: string;
  name: string;
  language: string | null;
};

export default async function StudentPage() {
  const studentId = await getStudentSession();

  if (!studentId) {
    redirect("/student-login");
  }

  const admin = createAdminClient();

  const { data: student, error: studentError } = await admin
    .from("students")
    .select("id, display_name, preferred_language")
    .eq("id", studentId)
    .single();

  if (studentError || !student) {
    redirect("/student-login");
  }

  const { data: lessonData, error: lessonError } = await admin
    .from("timetable_entries")
    .select(`
      id,
      student_id,
      day_of_week,
      lesson_number,
      start_time,
      end_time,
      subject_id,
      subjects(name)
    `)
    .eq("student_id", studentId)
    .order("day_of_week")
    .order("lesson_number");

  const { data: eventData, error: eventError } = await admin
    .from("schedule_events")
    .select(`
      id,
      student_id,
      day_of_week,
      event_type,
      period_number,
      start_time,
      end_time
    `)
    .eq("student_id", studentId)
    .order("day_of_week")
    .order("start_time");

  const { data: subjectData, error: subjectError } = await admin
    .from("subjects")
    .select("id, name, language")
    .order("name");

  if (lessonError) {
    console.error("Unable to load student timetable:", lessonError.message);
  }

  if (eventError) {
    console.error("Unable to load student schedule events:", eventError.message);
  }

  if (subjectError) {
    console.error("Unable to load subjects:", subjectError.message);
  }

  const lessonRows = (lessonData ?? []) as unknown as LessonRow[];
  const eventRows = (eventData ?? []) as unknown as ScheduleEventRow[];
  const subjects = (subjectData ?? []) as SubjectRow[];

  const lessons = lessonRows.map((lesson) => {
    const subject = Array.isArray(lesson.subjects)
      ? lesson.subjects[0]
      : lesson.subjects;

    return {
      id: lesson.id,
      student_id: lesson.student_id,
      day_of_week: lesson.day_of_week,
      lesson_number: lesson.lesson_number,
      start_time: lesson.start_time,
      end_time: lesson.end_time,
      subject_id: lesson.subject_id,
      subject_name: subject?.name ?? "Lesson",
    };
  });

  const scheduleEvents = eventRows.map((event) => ({
    id: event.id,
    student_id: event.student_id,
    day_of_week: event.day_of_week,
    event_type: event.event_type,
    period_number: event.period_number,
    start_time: event.start_time,
    end_time: event.end_time,
  }));

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">
                My Study Buddy
              </p>

              <h1 className="mt-2 text-3xl font-bold text-slate-900">
                Welcome, {student.display_name}!
              </h1>

              <p className="mt-3 text-slate-600">
                Ready for another great day of learning?
              </p>

              <p className="mt-2 text-sm text-slate-500">
                Language: {student.preferred_language || "English"}
              </p>
            </div>

            <StudentLogoutButton />
          </div>
        </div>

        <StudentTimetable
          lessons={lessons}
          scheduleEvents={scheduleEvents}
        />

        <StudentWeeklyReview studentName={student.display_name} />

        <StudentJournal subjects={subjects} />
        <StudentJournalHistory subjects={subjects} />
      </div>
    </main>
  );
}
