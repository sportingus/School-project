
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import StudentPinManager from "@/components/StudentPinManager";

type Student = {
  id: string;
  display_name: string;
};

export default async function StudentAccessPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: students, error } = await supabase
    .from("students")
    .select("id, display_name")
    .order("display_name");

  const studentList: Student[] = students ?? [];

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              My Study Buddy
            </h1>
            <p className="text-sm text-slate-500">
              Πρόσβαση μαθητών
            </p>
          </div>

          <Link
            href="/dashboard"
            className="rounded-lg border px-4 py-2 text-sm hover:bg-slate-50"
          >
            Επιστροφή
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-4xl space-y-8 px-6 py-10">
        <section>
          <h2 className="text-2xl font-bold text-slate-900">
            Student Access
          </h2>
          <p className="mt-2 text-slate-600">
            Δημιούργησε ή άλλαξε τον προσωπικό εξαψήφιο κωδικό
            πρόσβασης κάθε παιδιού.
          </p>
        </section>

        {error ? (
          <p className="rounded-lg bg-red-50 p-4 text-red-700">
            Σφάλμα φόρτωσης μαθητών: {error.message}
          </p>
        ) : studentList.length === 0 ? (
          <p className="rounded-lg border bg-white p-5 text-slate-600">
            Δεν βρέθηκαν μαθητές.
          </p>
        ) : (
          <StudentPinManager students={studentList} />
        )}

        <p className="text-sm text-slate-500">
          Οι κωδικοί αποθηκεύονται με ασφαλή κρυπτογραφική μορφή.
          Δεν εμφανίζονται ξανά μετά την αποθήκευση.
        </p>
      </div>
    </main>
  );
}
