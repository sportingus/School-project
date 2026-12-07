
import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/supabase/student-session";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const studentId = await getStudentSession();

    if (!studentId) {
      return NextResponse.json(
        { error: "Your session has expired. Please sign in again." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const attachmentId = searchParams.get("id");

    if (
      !attachmentId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        attachmentId
      )
    ) {
      return NextResponse.json(
        { error: "Invalid attachment ID." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: attachment, error: attachmentError } = await admin
      .from("journal_attachments")
      .select("id, student_id, file_path, file_name, mime_type")
      .eq("id", attachmentId)
      .eq("student_id", studentId)
      .single();

    if (attachmentError || !attachment) {
      return NextResponse.json(
        { error: "Attachment not found." },
        { status: 404 }
      );
    }

    const { data: file, error: downloadError } = await admin.storage
      .from("school-materials")
      .download(attachment.file_path);

    if (downloadError || !file) {
      console.error("Attachment download failed:", downloadError?.message);

      return NextResponse.json(
        { error: "Unable to download this attachment." },
        { status: 500 }
      );
    }

    const safeFileName = attachment.file_name.replace(/["\r\n]/g, "_");

    return new NextResponse(file, {
      status: 200,
      headers: {
        "Content-Type": attachment.mime_type,
        "Content-Disposition": `inline; filename="${safeFileName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Attachment download API error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
