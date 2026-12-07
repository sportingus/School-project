
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function TimetableTestPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("timetable_entries")
    .select(`
      id,
      day_of_week,
      lesson_number,
      start_time,
      end_time,
      students!inner(display_name),
      subjects!inner(name)
    `)
    .order("day_of_week")
    .order("lesson_number");

  return (
    <main className="min-h-screen bg-slate-50 p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <h1 className="text-2xl font-bold">Έλεγχος Ωρολογίων Προγραμμάτων</h1>

        {error ? (
          <p className="text-red-600">
            Database error: {error.message}
          </p>
        ) : (
          <>
            <p className="text-green-700">
              Επιτυχής ανάκτηση: {data?.length ?? 0} μαθήματα
            </p>

            {Object.entries(
              Object.groupBy(data ?? [], (entry) => {
                const student = entry.students as unknown as {
                  display_name: string;
                };
                return student.display_name;
              })
            ).map(([student, lessons]) => (
              <section key={student} className="rounded-xl bg-white p-5 shadow-sm">
                <h2 className="mb-3 text-xl font-semibold">{student}</h2>

                <p className="text-slate-600">
                  {lessons?.length ?? 0} εγγραφές προγράμματος
                </p>
              </section>
            ))}
          </>
        )}
      </div>
    </main>
  );
}
