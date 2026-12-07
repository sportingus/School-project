
"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  display_name: string;
};

export default function StudentPinManager({
  students,
}: {
  students: Student[];
}) {
  const [pins, setPins] = useState<Record<string, string>>({});
  const [confirmPins, setConfirmPins] = useState<Record<string, string>>({});
  const [testPins, setTestPins] = useState<Record<string, string>>({});

  const [savingId, setSavingId] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const [messages, setMessages] = useState<Record<string, string>>({});
  const [verificationResults, setVerificationResults] =
    useState<Record<string, string>>({});

  // Save or update a student's PIN
  async function savePin(studentId: string) {
    const pin = pins[studentId] ?? "";
    const confirmation = confirmPins[studentId] ?? "";

    if (!/^[0-9]{6}$/.test(pin)) {
      setMessages((previous) => ({
        ...previous,
        [studentId]: "Ο κωδικός πρέπει να έχει ακριβώς 6 ψηφία.",
      }));
      return;
    }

    if (pin !== confirmation) {
      setMessages((previous) => ({
        ...previous,
        [studentId]: "Οι δύο κωδικοί δεν ταιριάζουν.",
      }));
      return;
    }

    setSavingId(studentId);
    setMessages((previous) => ({
      ...previous,
      [studentId]: "",
    }));

    try {
      const supabase = createClient();

      const { error } = await supabase.rpc("set_student_pin", {
        p_student_id: studentId,
        p_pin: pin,
      });

      if (error) {
        setMessages((previous) => ({
          ...previous,
          [studentId]: `Σφάλμα αποθήκευσης: ${error.message}`,
        }));
        return;
      }

      setPins((previous) => ({ ...previous, [studentId]: "" }));
      setConfirmPins((previous) => ({ ...previous, [studentId]: "" }));

      setMessages((previous) => ({
        ...previous,
        [studentId]: "Ο κωδικός αποθηκεύτηκε με επιτυχία.",
      }));

      setVerificationResults((previous) => ({
        ...previous,
        [studentId]: "",
      }));
    } catch {
      setMessages((previous) => ({
        ...previous,
        [studentId]: "Παρουσιάστηκε απρόσμενο σφάλμα.",
      }));
    } finally {
      setSavingId(null);
    }
  }

  // Temporarily verify an existing PIN
  async function verifyPin(studentId: string) {
    const pin = testPins[studentId] ?? "";

    if (!/^[0-9]{6}$/.test(pin)) {
      setVerificationResults((previous) => ({
        ...previous,
        [studentId]: "Εισάγετε ακριβώς 6 ψηφία.",
      }));
      return;
    }

    setVerifyingId(studentId);
    setVerificationResults((previous) => ({
      ...previous,
      [studentId]: "",
    }));

    try {
      const supabase = createClient();

      const { data, error } = await supabase.rpc(
        "parent_verify_student_pin",
        {
          p_student_id: studentId,
          p_pin: pin,
        }
      );

      if (error) {
        setVerificationResults((previous) => ({
          ...previous,
          [studentId]: `Σφάλμα επαλήθευσης: ${error.message}`,
        }));
        return;
      }

      setVerificationResults((previous) => ({
        ...previous,
        [studentId]:
          data === true
            ? "Επιτυχία: Το PIN είναι σωστό."
            : "Αποτυχία: Το PIN δεν αντιστοιχεί.",
      }));
    } catch {
      setVerificationResults((previous) => ({
        ...previous,
        [studentId]: "Παρουσιάστηκε απρόσμενο σφάλμα.",
      }));
    } finally {
      // Clear the PIN input after every verification attempt
      setTestPins((previous) => ({
        ...previous,
        [studentId]: "",
      }));

      setVerifyingId(null);
    }
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      {students.map((student) => (
        <section
          key={student.id}
          className="space-y-5 rounded-2xl border bg-white p-6 shadow-sm"
        >
          <div>
            <h3 className="text-xl font-bold text-slate-900">
              {student.display_name}
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Προσωπικός κωδικός πρόσβασης
            </p>
          </div>

          {/* Set a new PIN */}
          <div>
            <label
              htmlFor={`pin-${student.id}`}
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Νέος εξαψήφιος κωδικός
            </label>

            <input
              id={`pin-${student.id}`}
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={pins[student.id] ?? ""}
              onChange={(event) =>
                setPins((previous) => ({
                  ...previous,
                  [student.id]: event.target.value
                    .replace(/\D/g, "")
                    .slice(0, 6),
                }))
              }
              placeholder="••••••"
              className="w-full rounded-lg border px-4 py-3 tracking-[0.4em]"
            />
          </div>

          {/* Confirm PIN */}
          <div>
            <label
              htmlFor={`confirm-${student.id}`}
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Επιβεβαίωση κωδικού
            </label>

            <input
              id={`confirm-${student.id}`}
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={confirmPins[student.id] ?? ""}
              onChange={(event) =>
                setConfirmPins((previous) => ({
                  ...previous,
                  [student.id]: event.target.value
                    .replace(/\D/g, "")
                    .slice(0, 6),
                }))
              }
              placeholder="••••••"
              className="w-full rounded-lg border px-4 py-3 tracking-[0.4em]"
            />
          </div>

          <button
            type="button"
            onClick={() => savePin(student.id)}
            disabled={savingId !== null || verifyingId !== null}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {savingId === student.id
              ? "Αποθήκευση..."
              : "Αποθήκευση PIN"}
          </button>

          {messages[student.id] && (
            <p
              aria-live="polite"
              className={`text-sm ${
                messages[student.id].includes("επιτυχία")
                  ? "text-green-700"
                  : "text-red-600"
              }`}
            >
              {messages[student.id]}
            </p>
          )}

          {/* Temporary PIN verification */}
          <div className="border-t pt-5">
            <h4 className="font-semibold text-slate-800">
              Έλεγχος υπάρχοντος PIN
            </h4>

            <p className="mt-1 mb-3 text-sm text-slate-500">
              Προσωρινός έλεγχος από τον γονέα.
            </p>

            <label
              htmlFor={`test-${student.id}`}
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Εισάγετε το PIN για έλεγχο
            </label>

            <input
              id={`test-${student.id}`}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={testPins[student.id] ?? ""}
              onChange={(event) =>
                setTestPins((previous) => ({
                  ...previous,
                  [student.id]: event.target.value
                    .replace(/\D/g, "")
                    .slice(0, 6),
                }))
              }
              placeholder="••••••"
              className="w-full rounded-lg border px-4 py-3 tracking-[0.4em]"
            />

            <button
              type="button"
              onClick={() => verifyPin(student.id)}
              disabled={savingId !== null || verifyingId !== null}
              className="mt-3 w-full rounded-lg border border-slate-300 px-4 py-3 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {verifyingId === student.id
                ? "Έλεγχος..."
                : "Έλεγχος PIN"}
            </button>

            {verificationResults[student.id] && (
              <p
                aria-live="polite"
                className={`mt-3 text-sm ${
                  verificationResults[student.id].startsWith("Επιτυχία")
                    ? "text-green-700"
                    : verificationResults[student.id].startsWith("Αποτυχία")
                      ? "text-red-600"
                      : "text-amber-700"
                }`}
              >
                {verificationResults[student.id]}
              </p>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
