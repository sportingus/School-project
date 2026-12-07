
"use client";

import { useState } from "react";

type Lesson = {
  id: string;
  student_id: string;
  day_of_week: number;
  lesson_number: number;
  start_time: string;
  end_time: string;
  subject_id: string | null;
  subject_name: string;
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
  lessons: Lesson[];
  scheduleEvents: ScheduleEvent[];
};

type TimetableItem =
  | {
      type: "lesson";
      id: string;
      start_time: string;
      end_time: string;
      lesson_number: number;
      subject_name: string;
    }
  | {
      type: "break";
      id: string;
      start_time: string;
      end_time: string;
      period_number: number | null;
    }
  | {
      type: "free_period";
      id: string;
      start_time: string;
      end_time: string;
      period_number: number | null;
    };

const days = [
  { id: 1, name: "Monday" },
  { id: 2, name: "Tuesday" },
  { id: 3, name: "Wednesday" },
  { id: 4, name: "Thursday" },
  { id: 5, name: "Friday" },
];

function formatTime(time: string) {
  return time.slice(0, 5);
}

export default function StudentTimetable({
  lessons,
  scheduleEvents,
}: Props) {
  const today = new Date().getDay();
  const initialDay = today >= 1 && today <= 5 ? today : 1;

  const [selectedDay, setSelectedDay] = useState(initialDay);

  const selectedLessons = lessons.filter(
    (lesson) => lesson.day_of_week === selectedDay
  );

  const selectedEvents = scheduleEvents.filter(
    (event) => event.day_of_week === selectedDay
  );

  const items: TimetableItem[] = [
    ...selectedLessons.map((lesson) => ({
      type: "lesson" as const,
      id: lesson.id,
      start_time: lesson.start_time,
      end_time: lesson.end_time,
      lesson_number: lesson.lesson_number,
      subject_name: lesson.subject_name,
    })),
    ...selectedEvents.map((event) => ({
      type: event.event_type,
      id: event.id,
      start_time: event.start_time,
      end_time: event.end_time,
      period_number: event.period_number,
    })),
  ].sort((a, b) => a.start_time.localeCompare(b.start_time));

  const isToday = selectedDay === today;

  return (
    <section className="mt-8 rounded-2xl bg-white p-5 shadow-sm sm:p-8">
      <div className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">
          My school day
        </p>

        <h2 className="mt-1 text-2xl font-bold text-slate-900">
          My timetable
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Check your lessons and get ready for the school day.
        </p>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {days.map((day) => (
          <button
            key={day.id}
            type="button"
            onClick={() => setSelectedDay(day.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              selectedDay === day.id
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {day.name}
            {day.id === today && (
              <span className="ml-1 text-xs">(Today)</span>
            )}
          </button>
        ))}
      </div>

      <div className="mb-5 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-800">
          {days.find((day) => day.id === selectedDay)?.name}
          {isToday ? " — Today" : ""}
        </h3>

        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
          {items.filter((item) => item.type === "lesson").length} lessons
        </span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl bg-slate-50 p-8 text-center">
          <p className="text-slate-600">
            No timetable entries for this day.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            if (item.type === "break") {
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-4 rounded-xl border border-amber-100 bg-amber-50 p-4"
                >
                  <div className="text-2xl">☕</div>
                  <div className="flex-1">
                    <p className="font-semibold text-amber-900">
                      Break time
                    </p>
                    <p className="text-sm text-amber-700">
                      {formatTime(item.start_time)} –{" "}
                      {formatTime(item.end_time)}
                    </p>
                  </div>
                </div>
              );
            }

            if (item.type === "free_period") {
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-4 rounded-xl border border-purple-100 bg-purple-50 p-4"
                >
                  <div className="text-2xl">📖</div>
                  <div className="flex-1">
                    <p className="font-semibold text-purple-900">
                      Free period / Self-study
                    </p>
                    <p className="text-sm text-purple-700">
                      {formatTime(item.start_time)} –{" "}
                      {formatTime(item.end_time)}
                    </p>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={item.id}
                className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 font-bold text-blue-700">
                  {item.lesson_number}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">
                    {item.subject_name}
                  </p>
                  <p className="text-sm text-slate-500">
                    {formatTime(item.start_time)} –{" "}
                    {formatTime(item.end_time)}
                  </p>
                </div>

                <span className="hidden text-xs font-medium text-slate-400 sm:block">
                  Lesson {item.lesson_number}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-6 text-center text-xs text-slate-400">
        Your timetable is read-only. Ask your parent if something needs
        to be changed.
      </p>
    </section>
  );
}
