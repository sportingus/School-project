
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getStudentSession } from "@/lib/supabase/student-session";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const BUCKET = "school-materials";
const MAX_FILE_SIZE = 1 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

export async function POST(request: Request) {
  let uploadedPath: string | null = null;

  try {
    const studentId = await getStudentSession();

    if (!studentId) {
      return NextResponse.json(
        { success: false, error: "Please log in again." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const journalEntryId = formData.get("journalEntryId");
    const file = formData.get("file");

    if (
      typeof journalEntryId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(journalEntryId)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid journal entry." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "Please select a file." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: "Files must be smaller than 1 MB." },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { success: false, error: "Only JPG, PNG, WebP and PDF files are allowed." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: entry, error: entryError } = await admin
      .from("journal_entries")
      .select("id")
      .eq("id", journalEntryId)
      .eq("student_id", studentId)
      .maybeSingle();

    if (entryError) {
      console.error("Journal entry lookup failed:", entryError.message);
      return NextResponse.json(
        { success: false, error: "Could not verify journal entry." },
        { status: 500 }
      );
    }

    if (!entry) {
      return NextResponse.json(
        { success: false, error: "Journal entry not found." },
        { status: 404 }
      );
    }

    const safeName = file.name
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(-100);

    const filePath = `${studentId}/${journalEntryId}/${randomUUID()}-${safeName}`;
    const fileBuffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await admin.storage
      .from(BUCKET)
      .upload(filePath, fileBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Storage upload failed:", uploadError.message);
      return NextResponse.json(
        { success: false, error: "Could not upload the file." },
        { status: 500 }
      );
    }

    uploadedPath = filePath;

    const { data: attachment, error: insertError } = await admin
      .from("journal_attachments")
      .insert({
        student_id: studentId,
        journal_entry_id: journalEntryId,
        file_path: filePath,
        file_name: file.name.slice(0, 255),
        mime_type: file.type,
        file_size: file.size,
      })
      .select("id, file_name, mime_type, file_size, created_at")
      .single();

    if (insertError) {
      console.error("Attachment record creation failed:", insertError.message);

      await admin.storage.from(BUCKET).remove([filePath]);

      return NextResponse.json(
        { success: false, error: "Could not save attachment details." },
        { status: 500 }
      );
    }

    uploadedPath = null;

    return NextResponse.json({
      success: true,
      attachment,
    });
  } catch (error) {
    console.error("Attachment upload error:", error);

    if (uploadedPath) {
      try {
        const admin = createAdminClient();
        await admin.storage.from(BUCKET).remove([uploadedPath]);
      } catch {
        console.error("Could not clean up uploaded file.");
      }
    }

    return NextResponse.json(
      { success: false, error: "An unexpected upload error occurred." },
      { status: 500 }
    );
  }
}
