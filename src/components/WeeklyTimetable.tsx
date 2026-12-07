
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Lesson = {
  id: string;
  student_id: string;
  student_name: string;
  day_of_week: number;
  lesson_number: number;
  start_time: string;
  end_time: string;
  subject_id: string;
  subject_name: string;
};

type Student = {
  id: string;
  display_name: string;
};

type Subject = {
  id: string;
  name: string;
  language: string | null;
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

type Props = {
  students: Student[];
  lessons: Lesson[];
  subjects: Subject[];
  scheduleEvents: ScheduleEvent[];
};

type DayItem =
  | {
      type: "lesson";
      start: string;
      end: string;
      period: number;
      lesson: Lesson;
    }
  | {
      type: "break";
      start: string;
      end: string;
      event: ScheduleEvent;
    }
  | {
      type: "free";
      start: string;
      end: string;
      period: number;
      event: ScheduleEvent;
    };

const days = [
  { id: 1, name: "Δευτέρα" },
  { id: 2, name: "Τρίτη" },
  { id: 3, name: "Τετάρτη" },
  { id: 4, name: "Πέμπτη" },
  { id: 5, name: "Παρασκευή" },
];

const periods = [1, 2, 3, 4, 5, 6, 7, 8];

const emptyForm = {
  id: "",
  day_of_week: 1,
  lesson_number: 1,
  subject_id: "",
  start_time: "08:00",
  end_time: "08:40",
};

function formatTime(time: string) {
  return time.slice(0, 5);
}

export default function WeeklyTimetable({
  students,
  lessons,
  subjects,
  scheduleEvents,
}: Props) {
  const router = useRouter();
  const supabase = createClient();

  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [selectedDay, setSelectedDay] = useState(1);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const studentLessons = lessons.filter(
    (lesson) => lesson.student_id === studentId
  );

  const studentEvents = scheduleEvents.filter(
    (event) => event.student_id === studentId
  );

  function openNewLesson(dayId: number) {
    const usedPeriods = [
      ...studentLessons
        .filter((lesson) => lesson.day_of_week === dayId)
        .map((lesson) => lesson.lesson_number),

      ...studentEvents
        .filter(
          (event) =>
            event.day_of_week === dayId &&
            event.event_type === "free_period" &&
            event.period_number !== null
        )
        .map((event) => event.period_number as number),
    ];

    const nextPeriod = periods.find(
      (period) => !usedPeriods.includes(period)
    );

    if (!nextPeriod) {
      alert("Δεν υπάρχει διαθέσιμη περίοδος αυτή την ημέρα.");
      return;
    }

    setForm({
      ...emptyForm,
      day_of_week: dayId,
      lesson_number: nextPeriod,
      subject_id: subjects[0]?.id ?? "",
    });

    setMessage("");
    setEditing(true);
  }

  function openEditLesson(lesson: Lesson) {
    setForm({
      id: lesson.id,
      day_of_week: lesson.day_of_week,
      lesson_number: lesson.lesson_number,
      subject_id: lesson.subject_id,
      start_time: formatTime(lesson.start_time),
      end_time: formatTime(lesson.end_time),
    });

    setMessage("");
    setEditing(true);
  }

  async function saveLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!studentId || !form.subject_id) {
      setMessage("Επίλεξε μάθημα.");
      return;
    }

    if (form.start_time >= form.end_time) {
      setMessage("Η ώρα λήξης πρέπει να είναι μετά την ώρα έναρξης.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      if (form.id) {
        // The database function safely handles occupied periods.
        const { error } = await supabase.rpc("update_timetable_lesson", {
          p_lesson_id: form.id,
          p_day_of_week: form.day_of_week,
          p_lesson_number: form.lesson_number,
          p_subject_id: form.subject_id,
          p_start_time: form.start_time,
          p_end_time: form.end_time,
        });

        if (error) throw error;
      } else {
        // Add a new lesson.
        const { error } = await supabase
          .from("timetable_entries")
          .insert({
            student_id: studentId,
            day_of_week: form.day_of_week,
            lesson_number: form.lesson_number,
            subject_id: form.subject_id,
            start_time: form.start_time,
            end_time: form.end_time,
          });

        if (error) throw error;
      }

      setEditing(false);
      router.refresh();
    } catch (error) {
      console.error("Timetable save error:", error);

      const details =
        error && typeof error === "object" && "message" in error
          ? String(error.message)
          : JSON.stringify(error);

      setMessage(`Σφάλμα αποθήκευσης: ${details}`);
    } finally {
      setSaving(false);
    }
  }

  async function deleteLesson() {
    if (!form.id) return;

    if (!window.confirm("Να διαγραφεί αυτό το μάθημα;")) return;

    setSaving(true);
    setMessage("");

    try {
      const { error } = await supabase
        .from("timetable_entries")
        .delete()
        .eq("id", form.id);

      if (error) throw error;

      setEditing(false);
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Παρουσιάστηκε σφάλμα κατά τη διαγραφή."
      );
    } finally {
      setSaving(false);
    }
  }

  function renderDay(dayId: number) {
    const dayLessons = studentLessons.filter(
      (lesson) => lesson.day_of_week === dayId
    );

    const dayEvents = studentEvents.filter(
      (event) => event.day_of_week === dayId
    );

    const items: DayItem[] = [
      ...dayLessons.map((lesson): DayItem => ({
        type: "lesson",
        start: formatTime(lesson.start_time),
        end: formatTime(lesson.end_time),
        period: lesson.lesson_number,
        lesson,
      })),

      ...dayEvents.map((event): DayItem => {
        if (event.event_type === "break") {
          return {
            type: "break",
            start: formatTime(event.start_time),
            end: formatTime(event.end_time),
            event,
          };
        }

        return {
          type: "free",
          start: formatTime(event.start_time),
          end: formatTime(event.end_time),
          period: event.period_number ?? 0,
          event,
        };
      }),
    ].sort((a, b) => a.start.localeCompare(b.start));

    return (
      <div className="space-y-3">
        {items.length === 0 ? (
          <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
            Δεν υπάρχουν προγραμματισμένα μαθήματα.
          </p>
        ) : (
          items.map((item) => {
            if (item.type === "break") {
              return (
                <article
                  key={item.event.id}
                  className="rounded-lg border border-slate-200 bg-slate-100 p-3"
                >
                  <div className="text-xs font-medium text-slate-500">
                    {item.start} – {item.end}
                  </div>
                  <h4 className="mt-2 font-semibold text-slate-600">
                    Διάλειμμα
                  </h4>
                </article>
              );
            }

            if (item.type === "free") {
              return (
                <article
                  key={item.event.id}
                  className="rounded-lg border border-slate-200 bg-slate-100 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">
                      {item.start} – {item.end}
                    </span>
                    <span className="text-xs text-slate-400">
                      {item.period}η περίοδος
                    </span>
                  </div>
                  <h4 className="mt-2 font-semibold text-slate-600">
                    Ελεύθερη περίοδος
                  </h4>
                </article>
              );
            }

            return (
              <button
                key={item.lesson.id}
                type="button"
                onClick={() => openEditLesson(item.lesson)}
                className="w-full rounded-lg border border-slate-200 bg-white p-3 text-left transition hover:border-blue-400 hover:bg-blue-50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500">
                    {item.start} – {item.end}
                  </span>
                  <span className="text-xs text-slate-400">
                    {item.period}η περίοδος
                  </span>
                </div>

                <h4 className="mt-2 font-semibold text-slate-900">
                  {item.lesson.subject_name}
                </h4>

                <p className="mt-1 text-xs text-blue-600">
                  Πατήστε για επεξεργασία
                </p>
              </button>
            );
          })
        )}

        <button
          type="button"
          onClick={() => openNewLesson(dayId)}
          className="w-full rounded-lg border border-dashed border-blue-300 p-3 text-sm font-medium text-blue-600 hover:bg-blue-50"
        >
          + Προσθήκη μαθήματος
        </button>
      </div>
    );
  }

  return (
    <section className="space-y-5">
      {/* Student selector */}
      <div className="flex flex-wrap gap-3">
        {students.map((student) => (
          <button
            key={student.id}
            type="button"
            onClick={() => setStudentId(student.id)}
            className={`rounded-lg px-5 py-2 font-medium ${
              studentId === student.id
                ? "bg-blue-600 text-white"
                : "border bg-white text-slate-700 hover:bg-slate-100"
            }`}
          >
            {student.display_name}
          </button>
        ))}
      </div>

      {/* Mobile day selector */}
      <div className="flex flex-wrap gap-2 md:hidden">
        {days.map((day) => (
          <button
            key={day.id}
            type="button"
            onClick={() => setSelectedDay(day.id)}
            className={`rounded-lg px-3 py-2 text-sm ${
              selectedDay === day.id
                ? "bg-blue-600 text-white"
                : "border bg-white text-slate-700"
            }`}
          >
            {day.name}
          </button>
        ))}
      </div>

      {/* Desktop: all five days */}
      <div className="hidden gap-3 md:grid md:grid-cols-5">
        {days.map((day) => (
          <div key={day.id} className="min-w-0">
            <h3 className="mb-3 rounded-lg bg-slate-100 p-3 text-center font-semibold">
              {day.name}
            </h3>
            {renderDay(day.id)}
          </div>
        ))}
      </div>

      {/* Mobile: selected day */}
      <div className="md:hidden">
        <h3 className="mb-3 text-lg font-semibold">
          {days.find((day) => day.id === selectedDay)?.name}
        </h3>
        {renderDay(selectedDay)}
      </div>

      {/* Lesson editor */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={saveLesson}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-xl font-bold text-slate-900">
              {form.id ? "Επεξεργασία μαθήματος" : "Νέο μάθημα"}
            </h3>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Ημέρα
              </label>
              <select
                value={form.day_of_week}
                onChange={(e) =>
                  setForm({
                    ...form,
                    day_of_week: Number(e.target.value),
                  })
                }
                className="w-full rounded-lg border p-2"
              >
                {days.map((day) => (
                  <option key={day.id} value={day.id}>
                    {day.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Περίοδος
              </label>
              <select
                value={form.lesson_number}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lesson_number: Number(e.target.value),
                  })
                }
                className="w-full rounded-lg border p-2"
              >
                {periods.map((period) => (
                  <option key={period} value={period}>
                    {period}η περίοδος
                  </option>
                ))}
              </select>

              {form.id && (
                <p className="mt-1 text-xs text-slate-500">
                  Αν η θέση είναι κατειλημμένη, τα δύο μαθήματα θα ανταλλαγούν.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Μάθημα
              </label>
              <select
                value={form.subject_id}
                onChange={(e) =>
                  setForm({ ...form, subject_id: e.target.value })
                }
                className="w-full rounded-lg border p-2"
                required
              >
                <option value="">Επίλεξε μάθημα</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Ώρα έναρξης
                </label>
                <input
                  type="time"
                  value={form.start_time}
                  onChange={(e) =>
                    setForm({ ...form, start_time: e.target.value })
                  }
                  className="w-full rounded-lg border p-2"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Ώρα λήξης
                </label>
                <input
                  type="time"
                  value={form.end_time}
                  onChange={(e) =>
                    setForm({ ...form, end_time: e.target.value })
                  }
                  className="w-full rounded-lg border p-2"
                  required
                />
              </div>
            </div>

            {message && (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {message}
              </p>
            )}

            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <div>
                {form.id && (
                  <button
                    type="button"
                    onClick={deleteLesson}
                    disabled={saving}
                    className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    Διαγραφή
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  disabled={saving}
                  className="rounded-lg border px-4 py-2 text-sm hover:bg-slate-50"
                >
                  Ακύρωση
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? "Αποθήκευση..." : "Αποθήκευση"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
