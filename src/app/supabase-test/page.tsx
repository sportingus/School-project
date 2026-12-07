"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Student = {
  id: string;
  display_name: string;
};

export default function SupabaseTestPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [message, setMessage] = useState("Not tested yet");
  const [loading, setLoading] = useState(false);

  async function testConnection() {
    setLoading(true);
    setMessage("Connecting to Supabase...");

    try {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("students")
        .select("id, display_name");

      if (error) {
        setMessage(`Connection/query error: ${error.message}`);
      } else {
        setStudents(data ?? []);
        setMessage(
          `Supabase responded successfully. ${data?.length ?? 0} student records returned.`
        );
      }
    } catch {
      setMessage("Could not reach Supabase. Please check the configuration.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen p-8">
      <div className="mx-auto max-w-xl space-y-6">
        <h1 className="text-2xl font-bold">My Study Buddy – Supabase Test</h1>

        <button
          onClick={testConnection}
          disabled={loading}
          className="rounded-lg bg-blue-600 px-5 py-3 text-white disabled:opacity-50"
        >
          {loading ? "Testing..." : "Test Supabase connection"}
        </button>

        <p>{message}</p>

        {students.length > 0 && (
          <div>
            <h2 className="mb-2 font-semibold">Students returned:</h2>
            <ul className="list-inside list-disc">
              {students.map((student) => (
                <li key={student.id}>{student.display_name}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </main>
  );
}