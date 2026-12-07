
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const students = [
  {
    id: "82323133-34d8-4943-9e0d-6c4d62a3fa52",
    name: "Maria",
  },
  {
    id: "697d6061-e67a-4c00-b25a-9c1f1b946b80",
    name: "Nikos",
  },
];

export default function StudentLoginPage() {
  const router = useRouter();

  const [studentId, setStudentId] = useState(students[0].id);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");

    if (!/^\d{6}$/.test(pin)) {
      setError("Please enter your six-digit PIN.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/student/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          studentId,
          pin,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "Login failed. Please try again.");
        return;
      }

      router.replace("/student");
      router.refresh();
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      setLoading(false);
      setPin("");
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-center text-3xl font-bold text-slate-900">
          My Study Buddy
        </h1>

        <p className="mt-2 text-center text-slate-500">
          Welcome! Please select your name and enter your PIN.
        </p>

        <form onSubmit={handleLogin} className="mt-8 space-y-5">
          <div>
            <label
              htmlFor="student"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Who are you?
            </label>

            <select
              id="student"
              value={studentId}
              onChange={(event) => setStudentId(event.target.value)}
              className="w-full rounded-lg border border-slate-300 p-3"
            >
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="pin"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Six-digit PIN
            </label>

            <input
              id="pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              pattern="[0-9]{6}"
              value={pin}
              onChange={(event) =>
                setPin(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="Enter your PIN"
              className="w-full rounded-lg border border-slate-300 p-3 text-center text-xl tracking-[0.5em]"
              required
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || pin.length !== 6}
            className="w-full rounded-lg bg-blue-600 p-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
