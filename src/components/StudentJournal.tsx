
"use client";

import { FormEvent, useRef, useState } from "react";

type Subject = {
  id: string;
  name: string;
  language: string | null;
};

type Props = {
  subjects: Subject[];
};

type SavedJournal = {
  id: string;
};

const MAX_FILE_SIZE = 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

export default function StudentJournal({ subjects }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [lessonDate, setLessonDate] = useState(
    new Date().toLocaleDateString("en-CA")
  );
  const [subjectId, setSubjectId] = useState("");
  const [book, setBook] = useState("");
  const [pages, setPages] = useState("");
  const [topics, setTopics] = useState("");
  const [notes, setNotes] = useState("");
  const [homework, setHomework] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setMessage("");
    setError("");

    try {
      // Validate selected files before saving the journal.
      for (const file of files) {
        if (!ALLOWED_TYPES.includes(file.type)) {
          setError(
            `${file.name}: Only JPG, PNG, WebP and PDF files are allowed.`
          );
          return;
        }

        if (file.size === 0 || file.size > MAX_FILE_SIZE) {
          setError(`${file.name}: Each file must be smaller than 1 MB.`);
          return;
        }
      }

      // Save the journal entry first.
      const response = await fetch("/api/student/journal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          lesson_date: lessonDate,
          subject_id: subjectId || null,
          book,
          pages,
          topics_covered: topics,
          notes,
          homework_description: homework,
          due_date: dueDate,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "Unable to save your journal.");
        return;
      }

      const journalEntry = result.entry as SavedJournal | undefined;

      if (files.length > 0 && !journalEntry?.id) {
        setError(
          "Journal saved, but its ID was not returned. Attachments were not uploaded."
        );
        return;
      }

      // Upload each attachment using the newly created journal entry ID.
      const uploadErrors: string[] = [];

      for (const file of files) {
        const formData = new FormData();
        formData.append("journalEntryId", journalEntry!.id);
        formData.append("file", file);

        const uploadResponse = await fetch(
          "/api/student/journal/attachments",
          {
            method: "POST",
            body: formData,
          }
        );

        const uploadResult = await uploadResponse.json();

        if (!uploadResponse.ok) {
          uploadErrors.push(
            `${file.name}: ${uploadResult.error || "Upload failed."}`
          );
        }
      }

      if (uploadErrors.length > 0) {
        setMessage("Your journal entry was saved.");
        setError(
          `Some attachments could not be uploaded:\n${uploadErrors.join("\n")}`
        );
      } else {
        setMessage(
          files.length > 0
            ? "Great work! Your journal and attachments have been saved."
            : "Great work! Your journal entry has been saved."
        );
      }

      setSubjectId("");
      setBook("");
      setPages("");
      setTopics("");
      setNotes("");
      setHomework("");
      setDueDate("");
      setFiles([]);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (submitError) {
      console.error("Journal save error:", submitError);
      setError("Unable to connect. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []);
    setError("");
    setMessage("");

    if (selectedFiles.length > 5) {
      setError("You can attach a maximum of 5 files per journal entry.");
      event.target.value = "";
      setFiles([]);
      return;
    }

    for (const file of selectedFiles) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setError(
          `${file.name}: Only JPG, PNG, WebP and PDF files are allowed.`
        );
        event.target.value = "";
        setFiles([]);
        return;
      }

      if (file.size === 0 || file.size > MAX_FILE_SIZE) {
        setError(`${file.name}: Each file must be smaller than 1 MB.`);
        event.target.value = "";
        setFiles([]);
        return;
      }
    }

    setFiles(selectedFiles);
  }

  const fieldClass =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  const labelClass = "mb-2 block text-sm font-semibold text-slate-700";

  return (
    <section className="mt-8 rounded-2xl bg-white p-5 shadow-sm sm:p-8">
      <div className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">
          My daily learning
        </p>

        <h2 className="mt-1 text-2xl font-bold text-slate-900">
          My Learning Journal
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Tell us what you learned today. Your notes will help you prepare
          your weekly presentation.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className={labelClass} htmlFor="lessonDate">
            Lesson date
          </label>
          <input
            id="lessonDate"
            type="date"
            required
            value={lessonDate}
            onChange={(event) => setLessonDate(event.target.value)}
            className={fieldClass}
          />
        </div>

        <div>
          <label className={labelClass} htmlFor="subject">
            Subject
          </label>
          <select
            id="subject"
            value={subjectId}
            onChange={(event) => setSubjectId(event.target.value)}
            className={fieldClass}
          >
            <option value="">Select a subject</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="book">
              Book or learning material
            </label>
            <input
              id="book"
              type="text"
              value={book}
              onChange={(event) => setBook(event.target.value)}
              placeholder="Book name"
              maxLength={200}
              className={fieldClass}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="pages">
              Pages or chapters
            </label>
            <input
              id="pages"
              type="text"
              value={pages}
              onChange={(event) => setPages(event.target.value)}
              placeholder="e.g. Pages 25–30"
              maxLength={100}
              className={fieldClass}
            />
          </div>
        </div>

        <div>
          <label className={labelClass} htmlFor="topics">
            What did I learn today?
          </label>
          <textarea
            id="topics"
            value={topics}
            onChange={(event) => setTopics(event.target.value)}
            placeholder="Describe the topics covered in class..."
            rows={4}
            maxLength={3000}
            className={fieldClass}
          />
        </div>

        <div>
          <label className={labelClass} htmlFor="notes">
            My notes and difficulties
          </label>
          <textarea
            id="notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="What did I find interesting or difficult?"
            rows={3}
            maxLength={3000}
            className={fieldClass}
          />
        </div>

        <div className="rounded-xl border border-slate-200 p-4 sm:p-5">
          <h3 className="mb-2 font-semibold text-slate-900">
            My photos and learning materials
          </h3>

          <p className="mb-4 text-sm text-slate-500">
            Add photos of your exercises, worksheets or PDF documents.
            You can attach up to 5 files, each up to 1 MB.
          </p>

          <label className={labelClass} htmlFor="attachments">
            Choose photos or documents
          </label>

          <input
            ref={fileInputRef}
            id="attachments"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleFileChange}
            disabled={loading}
            className="block w-full text-sm text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
          />

          {files.length > 0 && (
            <div className="mt-4 rounded-lg bg-slate-50 p-3">
              <p className="mb-2 text-sm font-semibold text-slate-700">
                Selected files
              </p>

              <ul className="space-y-2 text-sm text-slate-600">
                {files.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="flex justify-between gap-3">
                    <span className="break-all">{file.name}</span>
                    <span className="shrink-0">
                      {(file.size / 1024).toFixed(0)} KB
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-blue-50 p-4 sm:p-5">
          <h3 className="mb-4 font-semibold text-blue-900">
            Homework assigned
          </h3>

          <div className="space-y-4">
            <div>
              <label className={labelClass} htmlFor="homework">
                What homework do I have?
              </label>
              <textarea
                id="homework"
                value={homework}
                onChange={(event) => setHomework(event.target.value)}
                placeholder="Describe your homework..."
                rows={3}
                maxLength={2000}
                className={fieldClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="dueDate">
                Homework due date
              </label>
              <input
                id="dueDate"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className={fieldClass}
              />
            </div>
          </div>
        </div>

        {message && (
          <p className="whitespace-pre-line rounded-lg bg-green-50 p-3 text-sm text-green-800">
            {message}
          </p>
        )}

        {error && (
          <p className="whitespace-pre-line rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {loading ? "Saving journal and files..." : "Save my journal entry"}
        </button>
      </form>
    </section>
  );
}
