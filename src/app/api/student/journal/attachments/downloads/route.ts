
import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/supabase/student-session";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const BUCKET = "school-materials";

export async function GET(request: Request) {
  try {
    const studentId = await getStudentSession();

    if (!studentId) {
      return NextResponse.json(
        { success: false, error: "Please log in again." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const attachmentId = searchParams.get("id");

    if (
      !attachmentId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(attachmentId)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid attachment ID." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: attachment, error } = await admin
      .from("journal_attachments")
      .select("file_path, file_name, mime_type")
      .eq("id", attachmentId)
      .eq("student_id", studentId)
      .maybeSingle();

    if (error) {
      console.error("Attachment lookup failed:", error.message);
      return NextResponse.json(
        { success: false, error: "Could not retrieve attachment." },
        { status: 500 }
      );
    }

    if (!attachment) {
      return NextResponse.json(
        { success: false, error: "Attachment not found." },
        { status: 404 }
      );
    }

    const { data: file, error: downloadError } = await admin.storage
      .from(BUCKET)
      .download(attachment.file_path);

    if (downloadError || !file) {
      console.error("Storage download failed:", downloadError?.message);
      return NextResponse.json(
        { success: false, error: "Could not download file." },
        { status: 500 }
      );
    }

    const safeFileName = attachment.file_name.replace(/["\\\r\n]/g, "_");

    return new Response(file, {
      status: 200,
      headers: {
        "Content-Type": attachment.mime_type,
        "Content-Disposition": `inline; filename="${safeFileName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Attachment download error:", error);

    return NextResponse.json(
      { success: false, error: "An unexpected download error occurred." },
      { status: 500 }
    );
  }
}
