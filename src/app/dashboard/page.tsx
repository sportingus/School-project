
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import WeeklyTimetable from "@/components/WeeklyTimetable";

type Student = {
  id: string;
  display_name: string;
};

type Subject = {
  id: string;
  name: string;
  language: string | null;
};

type TimetableRecord = {
  id: string;
  student_id: string;
  day_of_week: number;
  lesson_number: number;
  start_time: string;
  end_time: string;
  subject_id: string;
  subjects: { name: string };
};

type ScheduleEvent = {
  id: string;
  student_id: string;
  day_of_week: number;
  event_type: "break" | "free_period";
  period_number: number | null;
  start_time: string;
  end_time: string;
};

export default async function DashboardPage() {
  const supabase = await createClient();

  // Check authentication
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Load students
  const { data: students, error: studentsError } = await supabase
    .from("students")
    .select("id, display_name")
    .order("display_name");

  const studentList: Student[] = students ?? [];

  // Load subjects
  const { data: subjectsData, error: subjectsError } = await supabase
    .from("subjects")
    .select("id, name, language")
    .order("name");

  const subjectList: Subject[] = subjectsData ?? [];

  // Load timetable lessons
  const { data: timetableData, error: timetableError } = await supabase
    .from("timetable_entries")
    .select(`
      id,
      student_id,
      day_of_week,
      lesson_number,
      start_time,
      end_time,
      subject_id,
      subjects!inner(name)
    `)
    .order("day_of_week")
    .order("lesson_number");

  // Load breaks and free periods
  const {
    data: scheduleEventsData,
    error: scheduleEventsError,
  } = await supabase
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
    .order("day_of_week")
    .order("start_time");

  // Prepare timetable data
  const records = (timetableData ?? []) as unknown as TimetableRecord[];

  const scheduleEvents: ScheduleEvent[] = scheduleEventsData ?? [];

  const lessons = records.map((record) => ({
    id: record.id,
    student_id: record.student_id,
    student_name:
      studentList.find((student) => student.id === record.student_id)
        ?.display_name ?? "",
    day_of_week: record.day_of_week,
    lesson_number: record.lesson_number,
    start_time: record.start_time,
    end_time: record.end_time,
    subject_id: record.subject_id,
    subject_name: record.subjects.name,
  }));

  // Check for database errors
  const loadError =
    studentsError ??
    subjectsError ??
    timetableError ??
    scheduleEventsError;

  return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              My Study Buddy
            </h1>
            <p className="text-sm text-slate-500">
              Γονικός Πίνακας Ελέγχου
            </p>
          </div>

          <form action="/auth/signout" method="post">
            <button className="rounded-lg border px-4 py-2 text-sm hover:bg-slate-50">
              Αποσύνδεση
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-10 px-6 py-10">
        {/* Welcome */}
        <section>
          <h2 className="text-2xl font-bold text-slate-900">
            Καλώς ήρθες!
          </h2>
          <p className="mt-2 text-slate-600">
            Παρακολούθησε το σχολικό πρόγραμμα και την πρόοδο των παιδιών.
          </p>
        </section>

        {/* Students */}
        <section>
          <h2 className="mb-5 text-xl font-semibold text-slate-900">
            Οι μαθητές μου
          </h2>

          {studentsError ? (
            <p className="text-red-600">
              Σφάλμα φόρτωσης μαθητών: {studentsError.message}
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              {studentList.map((student) => (
                <article
                  key={student.id}
                  className="rounded-2xl border bg-white p-6 shadow-sm"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-xl font-bold text-blue-700">
                      {student.display_name.charAt(0)}
                    </div>

                    <h3 className="text-xl font-bold text-slate-900">
                      {student.display_name}
                    </h3>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Student PIN Management */}
        <section>
          <Link
            href="/dashboard/student-access"
            className="flex items-center justify-between gap-4 rounded-2xl border bg-white p-6 shadow-sm transition hover:border-blue-400 hover:shadow-md"
          >
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Διαχείριση PIN μαθητών
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Ορισμός ή επαναφορά των PIN της Μαρίας και του Νίκου.
              </p>
            </div>

            <span className="shrink-0 rounded-lg bg-blue-100 px-4 py-2 font-semibold text-blue-700">
              Διαχείριση →
            </span>
          </Link>
        </section>

        {/* Weekly timetable */}
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Εβδομαδιαίο Ωρολόγιο Πρόγραμμα
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Τα πραγματικά μαθήματα της Μαρίας και του Νίκου.
            </p>
          </div>

          {loadError ? (
            <p className="rounded-lg bg-red-50 p-4 text-red-700">
              Σφάλμα φόρτωσης: {loadError.message}
            </p>
          ) : (
            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <WeeklyTimetable
                students={studentList}
                lessons={lessons}
                subjects={subjectList}
                scheduleEvents={scheduleEvents}
              />

              <p className="mt-4 text-xs text-slate-400">
                Σύνολο μαθημάτων: {lessons.length}
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
