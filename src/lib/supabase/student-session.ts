
import "server-only";

import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

const SESSION_COOKIE = "student_session";

export async function getStudentSession(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token || !/^[0-9a-f]{64}$/.test(token)) {
    return null;
  }

  const tokenHash = createHash("sha256")
    .update(token)
    .digest("hex");

  const admin = createAdminClient();

  const { data, error } = await admin.rpc(
    "validate_student_session",
    {
      p_token_hash: tokenHash,
    }
  );

  if (error) {
    console.error("Student session validation failed:", error.message);
    return null;
  }

  return typeof data === "string" ? data : null;
}
