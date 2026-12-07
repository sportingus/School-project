
"use client";

import { FormEvent, useEffect, useState } from "react";

type Homework = {
  id: string;
  description: string;
  due_date: string | null;
  completed: boolean | null;
};

type Subject = {
  id: string;
  name: string;
  language: string | null;
};

type JournalAttachment = {
  id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  created_at: string;
};

type JournalEntry = {
  id: string;
  lesson_date: string;
  book: string | null;
  pages: string | null;
  topics_covered: string | null;
  notes: string | null;
  created_at: string | null;
  subjects: Subject | Subject[] | null;
  homework: Homework[];
  journal_attachments: JournalAttachment[];
};

type Props = {
  subjects: Subject[];
};

type EditForm = {
  lesson_date: string;
  subject_id: string;
  book: string;
  pages: string;
  topics_covered: string;
  notes: string;
  homework: Homework[];
};

const MAX_FILE_SIZE = 1024 * 1024;
const MAX_FILES = 5;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

function AttachmentList({
  attachments,
}: {
  attachments: JournalAttachment[];
}) {
  if (!attachments || attachments.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg bg-purple-50 p-4">
      <p className="mb-3 font-semibold text-purple-900">
        My photos and learning materials
      </p>

      <div className="space-y-4">
        {attachments.map((attachment) => {
          const downloadUrl =
            `/api/student/journal/attachments/download?id=${encodeURIComponent(
              attachment.id
            )}`;

          const isImage = attachment.mime_type.startsWith("image/");

          return (
            <div
              key={attachment.id}
              className="rounded-lg border border-purple-100 bg-white p-3"
            >
              {isImage && (
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <img
                    src={downloadUrl}
                    alt={attachment.file_name}
                    className="mb-3 max-h-64 w-auto rounded-lg object-contain"
                  />
                </a>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-all text-sm font-medium text-slate-800">
                    {attachment.file_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {(attachment.file_size / 1024).toFixed(0)} KB
                  </p>
                </div>

                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-purple-600 px-3 py-2 text-sm font-semibold text-white hover:bg-purple-700"
                >
                  Open / Download
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function StudentJournalHistory({ subjects }: Props) {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");
  const [editMessage, setEditMessage] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  async function loadHistory() {
    const response = await fetch("/api/student/journal/history", {
      cache: "no-store",
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to load journal history.");
    }

    setEntries(result.entries ?? []);
  }

  useEffect(() => {
    let active = true;

    async function initialLoad() {
      try {
        const response = await fetch("/api/student/journal/history", {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to load journal history.");
        }

        if (active) {
          setEntries(result.entries ?? []);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load journal history."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    initialLoad();

    return () => {
      active = false;
    };
  }, []);

  function formatDate(date: string) {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  function formatDueDate(date: string | null) {
    if (!date) return "No due date";

    return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  async function toggleHomework(homeworkId: string, completed: boolean) {
    setUpdating(homeworkId);
    setError("");

    try {
      const response = await fetch(
        `/api/student/homework/${homeworkId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ completed }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update homework.");
      }

      setEntries((currentEntries) =>
        currentEntries.map((entry) => ({
          ...entry,
          homework: entry.homework.map((item) =>
            item.id === homeworkId
              ? { ...item, completed: result.homework.completed }
              : item
          ),
        }))
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update homework."
      );
    } finally {
      setUpdating(null);
    }
  }

  function startEditing(entry: JournalEntry) {
    const subject = Array.isArray(entry.subjects)
      ? entry.subjects[0]
      : entry.subjects;

    setEditingId(entry.id);
    setEditError("");
    setEditMessage("");
    setSelectedFiles([]);

    setEditForm({
      lesson_date: entry.lesson_date,
      subject_id: subject?.id ?? "",
      book: entry.book ?? "",
      pages: entry.pages ?? "",
      topics_covered: entry.topics_covered ?? "",
      notes: entry.notes ?? "",
      homework: (entry.homework ?? []).map((item) => ({ ...item })),
    });
  }

  function cancelEditing() {
    setEditingId(null);
    setEditForm(null);
    setEditError("");
    setEditMessage("");
    setSelectedFiles([]);
  }

  function handleFileSelection(fileList: FileList | null) {
    if (!fileList) return;

    const files = Array.from(fileList);

    if (files.length > MAX_FILES) {
      setEditError(`You can select up to ${MAX_FILES} files at a time.`);
      setSelectedFiles([]);
      return;
    }

    for (const file of files) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setEditError(
          `${file.name} is not supported. Use JPEG, PNG, WebP or PDF.`
        );
        setSelectedFiles([]);
        return;
      }

      if (file.size > MAX_FILE_SIZE) {
        setEditError(`${file.name} is larger than the 1 MB limit.`);
        setSelectedFiles([]);
        return;
      }
    }

    setEditError("");
    setSelectedFiles(files);
  }

  function updateHomeworkField(
    homeworkId: string,
    field: "description" | "due_date",
    value: string
  ) {
    if (!editForm) return;

    setEditForm({
      ...editForm,
      homework: editForm.homework.map((item) =>
        item.id === homeworkId
          ? { ...item, [field]: value || null }
          : item
      ),
    });
  }

  async function uploadSelectedFiles(journalEntryId: string) {
    for (const file of selectedFiles) {
      const formData = new FormData();
      formData.append("journalEntryId", journalEntryId);
      formData.append("file", file);

      const response = await fetch(
        "/api/student/journal/attachments",
        {
          method: "POST",
          body: formData,
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || `Unable to upload ${file.name}.`
        );
      }
    }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingId || !editForm) return;

    setSavingEdit(true);
    setEditError("");
    setEditMessage("");

    let journalSaved = false;

    try {
      const response = await fetch(
        `/api/student/journal/${editingId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            lesson_date: editForm.lesson_date,
            subject_id: editForm.subject_id || null,
            book: editForm.book,
            pages: editForm.pages,
            topics_covered: editForm.topics_covered,
            notes: editForm.notes,
            homework: editForm.homework.map((item) => ({
              id: item.id,
              description: item.description,
              due_date: item.due_date || null,
            })),
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save your changes.");
      }

      journalSaved = true;

      if (selectedFiles.length > 0) {
        await uploadSelectedFiles(editingId);
      }

      await loadHistory();

      setEditMessage("Your journal entry has been updated.");
      setEditingId(null);
      setEditForm(null);
      setSelectedFiles([]);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to save your changes.";

      if (journalSaved) {
        setEditError(
          `Your journal changes were saved, but an attachment could not be uploaded: ${message}`
        );

        try {
          await loadHistory();
        } catch {
          // Keep the original upload error visible.
        }
      } else {
        setEditError(message);
      }
    } finally {
      setSavingEdit(false);
    }
  }

  const fieldClass =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  const labelClass = "mb-2 block text-sm font-semibold text-slate-700";

  return (
    <section className="mt-8 rounded-2xl bg-white p-5 shadow-sm sm:p-8">
      <div className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">
          My school progress
        </p>

        <h2 className="mt-1 text-2xl font-bold text-slate-900">
          My Journal History
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Look back at what you learned and track your homework.
        </p>
      </div>

      {loading && (
        <p className="py-6 text-center text-slate-500">
          Loading your journal...
        </p>
      )}

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {editMessage && (
        <div className="mb-4 rounded-lg bg-green-50 p-4 text-sm text-green-800">
          {editMessage}
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <div className="rounded-xl bg-slate-50 p-8 text-center">
          <div className="mb-3 text-3xl">📚</div>
          <p className="font-semibold text-slate-800">
            Your journal is waiting!
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Save your first lesson in My Learning Journal to see it here.
          </p>
        </div>
      )}

      {!loading && entries.length > 0 && (
        <div className="space-y-4">
          <div className="mb-4 text-sm text-slate-500">
            {entries.length} journal {entries.length === 1 ? "entry" : "entries"}
          </div>

          {entries.map((entry) => {
            const subject = Array.isArray(entry.subjects)
              ? entry.subjects[0]
              : entry.subjects;

            const isEditing = editingId === entry.id;
            const attachments = entry.journal_attachments ?? [];

            return (
              <details
                key={entry.id}
                open={isEditing ? true : undefined}
                className="group overflow-hidden rounded-xl border border-slate-200"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-slate-50 p-4 hover:bg-slate-100">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">
                      {subject?.name ?? "General learning"}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {formatDate(entry.lesson_date)}
                    </p>
                  </div>

                  <span className="shrink-0 text-xl text-slate-400 transition-transform group-open:rotate-180">
                    ⌄
                  </span>
                </summary>

                <div className="space-y-4 p-4">
                  {!isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => startEditing(entry)}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                      >
                        Edit journal entry
                      </button>

                      {(entry.book || entry.pages) && (
                        <div>
                          <p className="text-sm font-semibold text-slate-700">
                            Book and pages
                          </p>
                          <p className="mt-1 text-sm text-slate-600">
                            {[entry.book, entry.pages]
                              .filter(Boolean)
                              .join(" — ")}
                          </p>
                        </div>
                      )}

                      {entry.topics_covered && (
                        <div>
                          <p className="text-sm font-semibold text-slate-700">
                            What I learned
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                            {entry.topics_covered}
                          </p>
                        </div>
                      )}

                      {entry.notes && (
                        <div>
                          <p className="text-sm font-semibold text-slate-700">
                            My notes and difficulties
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                            {entry.notes}
                          </p>
                        </div>
                      )}

                      <AttachmentList attachments={attachments} />

                      {entry.homework && entry.homework.length > 0 && (
                        <div className="rounded-lg bg-blue-50 p-4">
                          <p className="mb-3 font-semibold text-blue-900">
                            Homework
                          </p>

                          <div className="space-y-4">
                            {entry.homework.map((item) => (
                              <div key={item.id}>
                                <label className="flex cursor-pointer items-start gap-3">
                                  <input
                                    type="checkbox"
                                    checked={item.completed === true}
                                    disabled={updating === item.id}
                                    onChange={(event) =>
                                      toggleHomework(
                                        item.id,
                                        event.target.checked
                                      )
                                    }
                                    className="mt-1 h-5 w-5 rounded border-blue-300 accent-blue-600"
                                  />

                                  <span className="flex-1 text-sm text-blue-900">
                                    {item.description}
                                  </span>
                                </label>

                                <div className="ml-8 mt-2 flex flex-wrap items-center gap-2 text-xs">
                                  <span className="text-blue-700">
                                    Due: {formatDueDate(item.due_date)}
                                  </span>

                                  <span
                                    className={`rounded-full px-2 py-1 font-medium ${
                                      item.completed
                                        ? "bg-green-100 text-green-800"
                                        : "bg-amber-100 text-amber-800"
                                    }`}
                                  >
                                    {item.completed ? "Completed" : "Outstanding"}
                                  </span>

                                  {updating === item.id && (
                                    <span className="text-blue-600">
                                      Saving...
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <form onSubmit={saveEdit} className="space-y-5">
                      <h3 className="text-lg font-semibold text-slate-900">
                        Edit my journal entry
                      </h3>

                      {editError && (
                        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                          {editError}
                        </p>
                      )}

                      <div>
                        <label className={labelClass}>Lesson date</label>
                        <input
                          type="date"
                          required
                          value={editForm?.lesson_date ?? ""}
                          onChange={(event) =>
                            setEditForm((current) =>
                              current
                                ? { ...current, lesson_date: event.target.value }
                                : current
                            )
                          }
                          className={fieldClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Subject</label>
                        <select
                          value={editForm?.subject_id ?? ""}
                          onChange={(event) =>
                            setEditForm((current) =>
                              current
                                ? { ...current, subject_id: event.target.value }
                                : current
                            )
                          }
                          className={fieldClass}
                        >
                          <option value="">Select a subject</option>
                          {subjects.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className={labelClass}>Book</label>
                          <input
                            value={editForm?.book ?? ""}
                            onChange={(event) =>
                              setEditForm((current) =>
                                current
                                  ? { ...current, book: event.target.value }
                                  : current
                              )
                            }
                            maxLength={200}
                            className={fieldClass}
                          />
                        </div>

                        <div>
                          <label className={labelClass}>Pages</label>
                          <input
                            value={editForm?.pages ?? ""}
                            onChange={(event) =>
                              setEditForm((current) =>
                                current
                                  ? { ...current, pages: event.target.value }
                                  : current
                              )
                            }
                            maxLength={100}
                            className={fieldClass}
                          />
                        </div>
                      </div>

                      <div>
                        <label className={labelClass}>What I learned</label>
                        <textarea
                          rows={4}
                          maxLength={3000}
                          value={editForm?.topics_covered ?? ""}
                          onChange={(event) =>
                            setEditForm((current) =>
                              current
                                ? {
                                    ...current,
                                    topics_covered: event.target.value,
                                  }
                                : current
                            )
                          }
                          className={fieldClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>
                          My notes and difficulties
                        </label>
                        <textarea
                          rows={3}
                          maxLength={3000}
                          value={editForm?.notes ?? ""}
                          onChange={(event) =>
                            setEditForm((current) =>
                              current
                                ? { ...current, notes: event.target.value }
                                : current
                            )
                          }
                          className={fieldClass}
                        />
                      </div>

                      <AttachmentList attachments={attachments} />

                      <div className="rounded-xl border border-purple-200 bg-purple-50 p-4">
                        <h4 className="font-semibold text-purple-900">
                          Add more photos or learning materials
                        </h4>

                        <p className="mt-1 text-sm text-purple-800">
                          Select up to 5 additional files. JPEG, PNG, WebP and
                          PDF are supported. Maximum 1 MB per file.
                        </p>

                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          onChange={(event) =>
                            handleFileSelection(event.target.files)
                          }
                          className="mt-3 block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-purple-600 file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-purple-700"
                        />

                        {selectedFiles.length > 0 && (
                          <div className="mt-3 rounded-lg bg-white p-3">
                            <p className="mb-2 text-sm font-semibold text-slate-700">
                              Files selected:
                            </p>

                            <ul className="space-y-1 text-sm text-slate-600">
                              {selectedFiles.map((file, index) => (
                                <li key={`${file.name}-${index}`}>
                                  {file.name} — {(file.size / 1024).toFixed(0)} KB
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      {editForm && editForm.homework.length > 0 && (
                        <div className="rounded-xl bg-blue-50 p-4">
                          <h4 className="mb-4 font-semibold text-blue-900">
                            Edit homework
                          </h4>

                          {editForm.homework.map((item) => (
                            <div
                              key={item.id}
                              className="mb-4 space-y-3 last:mb-0"
                            >
                              <div>
                                <label className={labelClass}>
                                  Homework description
                                </label>
                                <textarea
                                  rows={2}
                                  maxLength={2000}
                                  value={item.description}
                                  onChange={(event) =>
                                    updateHomeworkField(
                                      item.id,
                                      "description",
                                      event.target.value
                                    )
                                  }
                                  className={fieldClass}
                                />
                              </div>

                              <div>
                                <label className={labelClass}>
                                  Due date
                                </label>
                                <input
                                  type="date"
                                  value={item.due_date ?? ""}
                                  onChange={(event) =>
                                    updateHomeworkField(
                                      item.id,
                                      "due_date",
                                      event.target.value
                                    )
                                  }
                                  className={fieldClass}
                                />
                              </div>

                              <p className="text-xs text-slate-600">
                                Current status:{" "}
                                {item.completed ? "Completed" : "Outstanding"}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-3">
                        <button
                          type="submit"
                          disabled={savingEdit}
                          className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {savingEdit
                            ? "Saving and uploading..."
                            : "Save changes"}
                        </button>

                        <button
                          type="button"
                          onClick={cancelEditing}
                          disabled={savingEdit}
                          className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </section>
  );
}
