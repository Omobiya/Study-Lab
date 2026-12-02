import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, getAuthenticatedUser, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  getResourceUploadFormat,
  isResourceFileSizeValid,
  MAX_RESOURCE_FILE_SIZE_BYTES,
  RESOURCE_STORAGE_BUCKET,
} from "@/lib/resource-files";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const uploadUrlLifetimeSeconds = 2 * 60 * 60;

async function readBody(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    return body && typeof body === "object" && !Array.isArray(body)
      ? body as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured for this deployment." }, { status: 503 });
  }
  const supabase = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const body = await readBody(request);
  if (!body) return NextResponse.json({ error: "A valid JSON object is required." }, { status: 400 });

  const courseId = typeof body.courseId === "string" ? body.courseId : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const fileName = typeof body.fileName === "string" ? body.fileName.trim() : "";
  const contentType = typeof body.contentType === "string" ? body.contentType.trim().toLowerCase() : "";
  const fileSize = body.fileSize;

  if (!uuidPattern.test(courseId)) {
    return NextResponse.json({ error: "A valid course is required." }, { status: 400 });
  }
  if (!title || title.length > 255) {
    return NextResponse.json({ error: "Resource title must be between 1 and 255 characters." }, { status: 400 });
  }
  if (
    !fileName ||
    fileName.length > 255 ||
    /[\\/\u0000-\u001f\u007f]/.test(fileName)
  ) {
    return NextResponse.json({ error: "Provide a valid file name of up to 255 characters." }, { status: 400 });
  }
  const format = getResourceUploadFormat(fileName);
  if (!format || format.contentType !== contentType) {
    return NextResponse.json({ error: "Supported files are PDF, DOCX, PPTX, and TXT with a matching content type." }, { status: 415 });
  }
  if (!isResourceFileSizeValid(fileSize)) {
    return NextResponse.json({ error: "File size must be between 1 byte and 25 MB." }, { status: 413 });
  }
  const { data: course, error: courseError } = await supabase
    .from("courses")
    .select("id")
    .eq("id", courseId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (courseError) {
    console.error("Could not verify the upload course.", courseError);
    return NextResponse.json({ error: "Could not prepare the file upload." }, { status: 500 });
  }
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 });

  const storagePath = `${user.id}/${courseId}/${crypto.randomUUID()}.${format.extension}`;
  const { data, error } = await supabase.storage
    .from(RESOURCE_STORAGE_BUCKET)
    .createSignedUploadUrl(storagePath);
  if (error) {
    console.error("Could not create a signed resource upload URL.", error);
    return NextResponse.json({ error: "Could not prepare the file upload." }, { status: 500 });
  }

  return NextResponse.json({
    bucket: RESOURCE_STORAGE_BUCKET,
    storagePath: data.path,
    signedUrl: data.signedUrl,
    token: data.token,
    expiresInSeconds: uploadUrlLifetimeSeconds,
    maxFileSizeBytes: MAX_RESOURCE_FILE_SIZE_BYTES,
  }, {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
}
