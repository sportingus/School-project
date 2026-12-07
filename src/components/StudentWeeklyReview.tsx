
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type JournalAttachment = {
  id: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  created_at?: string;
};

type JournalEntry = {
  id: string;
  lesson_date: string;
  book: string | null;
  pages: string | null;
  topics_covered: string | null;
  notes: string | null;
  subject_id: string | null;
  subjects: { name: string } | { name: string }[] | null;
  journal_attachments?: JournalAttachment[];
};

type HomeworkItem = {
  id: string;
  description: string;
  due_date: string | null;
  completed: boolean | null;
};

type TestAttempt = {
  id: string;
  score: number | null;
  max_score: number | null;
  submitted_at: string;
  feedback?: unknown;
  tests?: { title?: string } | { title?: string }[] | null;
};

type WeeklySummary = {
  journalEntries: JournalEntry[];
  homework: HomeworkItem[];
  testAttempts: TestAttempt[];
};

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

type StudentWeeklyReviewProps = {
  studentName: string;
};

const emptyReview: ReviewData = {
  weekSummary: "",
  learningBySubject: "",
  lessonsCovered: "",
  homework: "",
  tests: "",
  achievements: "",
  difficulties: "",
  materials: "",
  nextWeek: "",
};

const reviewSections: {
  key: keyof ReviewData;
  title: string;
  question: string;
  prompt: string;
}[] = [
  {
    key: "weekSummary",
    title: "1. My week at school",
    question:
      "What happened this week? What activities or interesting things did you do?",
    prompt: "This week at school...",
  },
  {
    key: "learningBySubject",
    title: "2. What I learned",
    question:
      "Write about the most important things you learned in your subjects.",
    prompt: "In Mathematics I learned... In English I learned...",
  },
  {
    key: "lessonsCovered",
    title: "3. My lessons",
    question: "Which books, chapters and pages did you cover this week?",
    prompt: "In my lessons we covered...",
  },
  {
    key: "homework",
    title: "4. My homework",
    question:
      "What homework did you receive? What did you finish? Is anything still outstanding?",
    prompt: "I completed... I still need to...",
  },
  {
    key: "tests",
    title: "5. Tests and assessments",
    question:
      "Did you have any tests, quizzes or assessments? How did they go? What did you learn from them?",
    prompt: "This week I had... I felt...",
  },
  {
    key: "achievements",
    title: "6. My achievements",
    question: "What went particularly well? What are you proud of?",
    prompt: "I am proud of myself because...",
  },
  {
    key: "difficulties",
    title: "7. My difficulties",
    question:
      "What did you find difficult? Is there anything you would like help with?",
    prompt: "I found ... difficult because...",
  },
  {
    key: "materials",
    title: "8. My photos and materials",
    question:
      "Which photos, worksheets or other materials would you like to include?",
    prompt: "I would like to include...",
  },
  {
    key: "nextWeek",
    title: "9. My plans for next week",
    question:
      "What do you need to prepare? What would you like to improve or achieve?",
    prompt: "Next week I want to...",
  },
];

function getSubjectName(entry: JournalEntry): string {
  const subject = Array.isArray(entry.subjects)
    ? entry.subjects[0]
    : entry.subjects;

  return subject?.name || "Unspecified subject";
}

function hasLessonDetails(entry: JournalEntry): boolean {
  return Boolean(
    entry.book?.trim() ||
      entry.pages?.trim() ||
      entry.topics_covered?.trim() ||
      entry.notes?.trim()
  );
}

function formatDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB");
}

function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getTodayDate(): string {
  return toISODate(new Date());
}

function getWeekStartForDate(value: string): string {
  const selected = new Date(`${value}T00:00:00`);
  const day = selected.getDay();
  const difference = day === 0 ? -6 : 1 - day;
  selected.setDate(selected.getDate() + difference);

  return toISODate(selected);
}

function getWeekEnd(weekStart: string): string {
  const sunday = new Date(`${weekStart}T00:00:00`);
  sunday.setDate(sunday.getDate() + 6);

  return toISODate(sunday);
}

function getISOWeekNumber(value: string): number {
  const date = new Date(`${value}T00:00:00Z`);
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);

  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function getTestTitle(attempt: TestAttempt): string {
  const test = Array.isArray(attempt.tests)
    ? attempt.tests[0]
    : attempt.tests;

  return test?.title || "Test or assessment";
}

function AttachmentLink({
  attachment,
}: {
  attachment: JournalAttachment;
}) {
  const isImage = attachment.mime_type.startsWith("image/");

  return (
    <a
      href={`/api/student/journal/attachments/download?id=${encodeURIComponent(
        attachment.id
      )}`}
      target="_blank"
      rel="noreferrer"
      className="block text-blue-700 underline hover:text-blue-900"
    >
      {isImage ? "📷 " : "📄 "}
      {attachment.file_name}
    </a>
  );
}

export default function StudentWeeklyReview({
  studentName,
}: StudentWeeklyReviewProps) {
  const [selectedDate, setSelectedDate] = useState(getTodayDate);
  const weekStart = getWeekStartForDate(selectedDate);
  const weekEnd = getWeekEnd(weekStart);
  const weekNumber = getISOWeekNumber(weekStart);

  const [review, setReview] = useState<ReviewData>(emptyReview);

  const [summary, setSummary] = useState<WeeklySummary>({
    journalEntries: [],
    homework: [],
    testAttempts: [],
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [reviewResponse, summaryResponse] = await Promise.all([
        fetch(
          `/api/student/weekly-review?weekStart=${encodeURIComponent(weekStart)}`,
          { cache: "no-store" }
        ),
        fetch(
          `/api/student/weekly-review/summary?weekStart=${encodeURIComponent(
            weekStart
          )}`,
          { cache: "no-store" }
        ),
      ]);

      const reviewResult = await reviewResponse.json();
      const summaryResult = await summaryResponse.json();

      if (!reviewResponse.ok) {
        throw new Error(
          reviewResult.error || "Unable to load your weekly review."
        );
      }

      if (!summaryResponse.ok) {
        throw new Error(
          summaryResult.error || "Unable to load your school summary."
        );
      }

      const savedReview =
        reviewResult.reviewData ??
        reviewResult.review?.review_data ??
        reviewResult.review?.reviewData ??
        {};

      setReview({
        ...emptyReview,
        ...(savedReview as Partial<ReviewData>),
      });

      setSummary({
        journalEntries: summaryResult.summary?.journalEntries ?? [],
        homework: summaryResult.summary?.homework ?? [],
        testAttempts: summaryResult.summary?.testAttempts ?? [],
      });
      setIsDirty(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [weekStart]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const meaningfulEntries = useMemo(
    () =>
      summary.journalEntries.filter(
        (entry) => Boolean(entry.subject_id) || hasLessonDetails(entry)
      ),
    [summary.journalEntries]
  );

  const materialOnlyAttachments = useMemo(
    () =>
      summary.journalEntries
        .filter(
          (entry) =>
            !entry.subject_id &&
            !hasLessonDetails(entry) &&
            (entry.journal_attachments?.length ?? 0) > 0
        )
        .flatMap((entry) => entry.journal_attachments ?? []),
    [summary.journalEntries]
  );

  const groupedLessons = useMemo(() => {
    const groups = new Map<string, JournalEntry[]>();

    for (const entry of meaningfulEntries) {
      const subject = getSubjectName(entry);
      const existing = groups.get(subject) ?? [];
      existing.push(entry);
      groups.set(subject, existing);
    }

    return Array.from(groups.entries());
  }, [meaningfulEntries]);

  const completedSections = reviewSections.filter((section) =>
    review[section.key].trim()
  ).length;

  async function saveDraft(): Promise<boolean> {
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/student/weekly-review", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          weekStart,
          reviewData: review,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save your review.");
      }

      setMessage("Your weekly review has been saved successfully.");
      setIsDirty(false);
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save your review."
      );
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function generatePresentation() {
    if (completedSections !== 9) {
      setError("Please complete all nine sections before generating.");
      return;
    }

    setGenerating(true);
    setMessage("");
    setError("");

    try {
      // Save the latest reflections first.
      const saveResponse = await fetch("/api/student/weekly-review", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          weekStart,
          reviewData: review,
        }),
      });

      const saveResult = await saveResponse.json();

      if (!saveResponse.ok) {
        throw new Error(
          saveResult.error || "Unable to save your weekly review."
        );
      }
      setIsDirty(false);

      // Generate the PowerPoint.
      const response = await fetch(
        "/api/student/weekly-review/generate",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ weekStart }),
        }
      );

      if (!response.ok) {
        const result = await response.json();
        throw new Error(
          result.error || "Unable to generate your presentation."
        );
      }

      // Download the generated PowerPoint.
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const safeName = studentName.replace(/[^a-z0-9]/gi, "-");

      link.href = url;
      link.download = `${safeName}-weekly-review.pptx`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      setMessage(
        "Your presentation is ready! Open it and check your work. If you want to make changes, return to your reflections and generate it again."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate your presentation."
      );
    } finally {
      setGenerating(false);
    }
  }

  function updateReview(key: keyof ReviewData, value: string) {
    setReview((current) => ({
      ...current,
      [key]: value,
    }));

    setIsDirty(true);
    setMessage("");
  }

  function handleDateChange(value: string) {
    if (!value || value === selectedDate) return;

    const nextWeekStart = getWeekStartForDate(value);

    // Selecting another day in the same week only updates the date control.
    if (nextWeekStart === weekStart) {
      setSelectedDate(value);
      return;
    }

    if (isDirty) {
      const confirmed = window.confirm(
        "You have unsaved changes. Changing the week will discard them. Continue?"
      );
      if (!confirmed) return;
    }

    setSelectedDate(value);
    setMessage("");
  }

  if (loading) {
    return (
      <section className="mt-8 rounded-2xl border bg-white p-6 shadow-sm">
        <p className="text-slate-600">
          Loading your weekly school review...
        </p>
      </section>
    );
  }

  return (
    <section className="mt-8 rounded-2xl border bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-2xl font-bold text-slate-900">
        My Weekly School Review
      </h2>

      <p className="mt-2 text-slate-600">
        Hello {studentName}! Review your school activities and then add your
        own thoughts.
      </p>

      {/* Select a week to review or reproduce a past presentation */}
      <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-5">
        <label
          htmlFor="weekly-review-date"
          className="block text-sm font-semibold text-slate-700"
        >
          Choose a date in the week you want to review
        </label>
        <input
          id="weekly-review-date"
          type="date"
          value={selectedDate}
          onChange={(event) => handleDateChange(event.target.value)}
          disabled={saving || generating}
          className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800 sm:max-w-xs"
        />

        <div className="mt-4 rounded-lg bg-white p-4">
          <p className="text-sm font-semibold text-blue-700">
            Week {weekNumber}
          </p>
          <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                From
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {formatDate(weekStart)}
              </p>
            </div>
            <span className="text-slate-400">→</span>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                To
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {formatDate(weekEnd)}
              </p>
            </div>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-600">
          The selected date automatically determines the Monday-to-Sunday week.
        </p>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex justify-between text-sm text-blue-700">
          <span>{completedSections} of 9 sections completed</span>
          <span>{Math.round((completedSections / 9) * 100)}%</span>
        </div>

        <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-blue-600 transition-all"
            style={{
              width: `${(completedSections / 9) * 100}%`,
            }}
          />
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {/* Automatically collected school information */}
      <div className="mt-7 rounded-xl border border-blue-100 bg-blue-50 p-5">
        <h3 className="text-xl font-bold text-slate-900">
          My School Week
        </h3>

        <p className="mt-1 text-sm text-slate-600">
          Information collected automatically from your school journal.
        </p>

        <div className="mt-6">
          <h4 className="mb-3 text-lg font-semibold text-slate-900">
            Lessons and learning ({meaningfulEntries.length})
          </h4>

          {meaningfulEntries.length === 0 ? (
            <p className="rounded-lg bg-white p-4 text-slate-600">
              No lessons have been recorded in your journal this week yet.
            </p>
          ) : (
            <div className="space-y-4">
              {groupedLessons.map(([subject, entries]) => (
                <div key={subject}>
                  <h5 className="mb-2 font-semibold text-slate-800">
                    {subject}
                  </h5>

                  <div className="space-y-3">
                    {entries.map((entry) => (
                      <article
                        key={entry.id}
                        className="rounded-lg border border-slate-200 bg-white p-4"
                      >
                        <p className="text-sm text-slate-500">
                          {formatDate(entry.lesson_date)}
                        </p>

                        {entry.book && (
                          <p className="mt-2 text-slate-700">
                            <strong>Book:</strong> {entry.book}
                          </p>
                        )}

                        {entry.pages && (
                          <p className="text-slate-700">
                            <strong>Pages:</strong> {entry.pages}
                          </p>
                        )}

                        {entry.topics_covered && (
                          <p className="mt-2 text-slate-700">
                            <strong>Topics:</strong>{" "}
                            {entry.topics_covered}
                          </p>
                        )}

                        {entry.notes && (
                          <p className="mt-2 text-slate-700">
                            <strong>Notes:</strong> {entry.notes}
                          </p>
                        )}

                        {(entry.journal_attachments?.length ?? 0) > 0 && (
                          <div className="mt-3 border-t pt-3">
                            <p className="mb-2 text-sm font-semibold text-slate-600">
                              Photos and materials
                            </p>

                            <div className="space-y-1">
                              {entry.journal_attachments?.map(
                                (attachment) => (
                                  <AttachmentLink
                                    key={attachment.id}
                                    attachment={attachment}
                                  />
                                )
                              )}
                            </div>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Attachments from entries without lesson details */}
        <div className="mt-7 border-t border-blue-200 pt-5">
          <h4 className="text-lg font-semibold text-slate-900">
            Photos and Materials
          </h4>

          <p className="mt-1 text-sm text-slate-600">
            Additional photos and files from your school week.
          </p>

          {materialOnlyAttachments.length === 0 ? (
            <p className="mt-3 rounded-lg bg-white p-4 text-sm text-slate-600">
              No additional photos or materials recorded this week.
            </p>
          ) : (
            <div className="mt-3 space-y-2 rounded-lg bg-white p-4">
              {materialOnlyAttachments.map((attachment) => (
                <AttachmentLink
                  key={attachment.id}
                  attachment={attachment}
                />
              ))}
            </div>
          )}
        </div>

        {/* Homework */}
        <div className="mt-7">
          <h4 className="mb-3 text-lg font-semibold text-slate-900">
            My homework ({summary.homework.length})
          </h4>

          {summary.homework.length === 0 ? (
            <p className="rounded-lg bg-white p-4 text-slate-600">
              No homework recorded this week.
            </p>
          ) : (
            <div className="space-y-2">
              {summary.homework.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg bg-white p-4"
                >
                  <p className="text-slate-800">
                    {item.completed ? "✓" : "○"} {item.description}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    {item.due_date
                      ? `Due: ${formatDate(item.due_date)}`
                      : "No due date"}{" "}
                    · {item.completed ? "Completed" : "Outstanding"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tests */}
        <div className="mt-7">
          <h4 className="mb-3 text-lg font-semibold text-slate-900">
            Tests and assessments ({summary.testAttempts.length})
          </h4>

          {summary.testAttempts.length === 0 ? (
            <p className="text-slate-600">
              No submitted tests recorded this week.
            </p>
          ) : (
            <div className="space-y-2">
              {summary.testAttempts.map((attempt) => (
                <div
                  key={attempt.id}
                  className="rounded-lg bg-white p-4"
                >
                  <p className="font-semibold text-slate-800">
                    {getTestTitle(attempt)}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {attempt.score !== null && attempt.max_score !== null
                      ? `Score: ${attempt.score} / ${attempt.max_score}`
                      : "Submitted"}
                  </p>
                  <p className="text-sm text-slate-500">
                    {new Date(attempt.submitted_at).toLocaleDateString(
                      "en-GB"
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Personal reflections */}
      <div className="mt-8">
        <h3 className="text-2xl font-bold text-slate-900">
          My Personal Reflections
        </h3>

        <p className="mt-2 text-slate-600">
          These are your own thoughts. Take your time and write in your own
          words.
        </p>

        <div className="mt-6 space-y-8">
          {reviewSections.map((section) => (
            <div key={section.key}>
              <label
                htmlFor={section.key}
                className="block text-lg font-semibold text-slate-900"
              >
                {section.title}
              </label>

              <p className="mt-2 text-slate-600">
                {section.question}
              </p>

              <div className="mt-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
                Need some help getting started? {section.prompt}
              </div>

              <textarea
                id={section.key}
                value={review[section.key]}
                onChange={(event) =>
                  updateReview(section.key, event.target.value)
                }
                placeholder="Write your thoughts here..."
                rows={4}
                className="mt-3 w-full rounded-lg border border-slate-300 p-3 text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Save draft */}
      <div className="mt-8 border-t pt-6">
        <button
          type="button"
          onClick={saveDraft}
          disabled={saving || generating}
          className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save my weekly review"}
        </button>
      </div>

      {/* Generate presentation */}
      <div className="mt-6 rounded-xl border border-purple-200 bg-purple-50 p-5">
        <h3 className="text-xl font-bold text-slate-900">
          My Weekly Presentation
        </h3>

        <p className="mt-2 text-slate-600">
          When all nine sections are complete, create your weekly PowerPoint
          presentation!
        </p>

        <button
          type="button"
          onClick={generatePresentation}
          disabled={completedSections !== 9 || saving || generating}
          className="mt-4 rounded-lg bg-purple-600 px-6 py-3 font-semibold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {generating
            ? "Creating your presentation..."
            : "Generate My Presentation"}
        </button>

        {completedSections !== 9 && (
          <p className="mt-2 text-sm text-slate-600">
            Complete all nine reflection sections to unlock this button.
          </p>
        )}
      </div>

      {message && (
        <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">
          {message}
        </p>
      )}

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
