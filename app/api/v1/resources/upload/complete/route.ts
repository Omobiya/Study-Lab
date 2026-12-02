import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, getAuthenticatedUser, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  getResourceUploadFormat,
  isResourceFileSizeValid,
  normalizeResourceTags,
  RESOURCE_STORAGE_BUCKET,
} from "@/lib/resource-files";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type UploadedResourceRow = {
  id: string;
  course_id: string;
  title: string;
  kind: "PDF" | "DOC" | "PPT";
  detail: string;
  external_url: null;
  tags: string[];
  updated_at: string;
};

function toResource(row: UploadedResourceRow) {
  return {
    id: row.id,
    courseId: row.course_id,
    title: row.title,
    kind: row.kind,
    detail: row.detail,
    externalUrl: row.external_url,
    tags: row.tags,
    updatedAt: row.updated_at,
    saved: false,
  };
}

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

  const storagePath = typeof body.storagePath === "string" ? body.storagePath : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const fileName = typeof body.fileName === "string" ? body.fileName.trim() : "";
  const tags = body.tags === undefined ? [] : normalizeResourceTags(body.tags);
  const [ownerId, courseId, objectName, ...extraPathParts] = storagePath.split("/");
  const objectNameMatch = /^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.([a-z0-9]+)$/i.exec(objectName ?? "");
  const format = getResourceUploadFormat(fileName);

  if (
    ownerId !== user.id ||
    !uuidPattern.test(courseId ?? "") ||
    extraPathParts.length > 0 ||
    !objectNameMatch
  ) {
    return NextResponse.json({ error: "Upload not found." }, { status: 404 });
  }
  if (!title || title.length > 255) {
    return NextResponse.json({ error: "Resource title must be between 1 and 255 characters." }, { status: 400 });
  }
  if (
    !fileName ||
    fileName.length > 255 ||
    /[\\/\u0000-\u001f\u007f]/.test(fileName) ||
    !format ||
    format.extension !== objectNameMatch[2].toLowerCase()
  ) {
    return NextResponse.json({ error: "The uploaded file name is invalid or unsupported." }, { status: 400 });
  }
  if (!tags) {
    return NextResponse.json({ error: "Provide up to five tags, each no longer than 32 characters." }, { status: 400 });
  }

  const { data: course, error: courseError } = await supabase
    .from("courses")
    .select("id")
    .eq("id", courseId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (courseError) {
    console.error("Could not verify the completed upload course.", courseError);
    return NextResponse.json({ error: "Could not complete the file upload." }, { status: 500 });
  }
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 });

  const { data: existing, error: existingError } = await supabase
    .from("resources")
    .select("id, course_id, title, kind, detail, external_url, tags, updated_at")
    .eq("owner_id", user.id)
    .eq("storage_path", storagePath)
    .maybeSingle();
  if (existingError) {
    console.error("Could not check whether the upload was already completed.", existingError);
    return NextResponse.json({ error: "Could not complete the file upload." }, { status: 500 });
  }
  if (existing) return NextResponse.json(toResource(existing as UploadedResourceRow));

  const { data: fileInfo, error: fileInfoError } = await supabase.storage
    .from(RESOURCE_STORAGE_BUCKET)
    .info(storagePath);
  if (fileInfoError) {
    console.error("Could not verify the uploaded file.", fileInfoError);
    return NextResponse.json({ error: "Upload the file before completing its resource record." }, { status: 409 });
  }
  if (
    fileInfo.contentType !== format.contentType ||
    !isResourceFileSizeValid(fileInfo.size)
  ) {
    return NextResponse.json({ error: "The uploaded file does not meet the supported type or size limits." }, { status: 422 });
  }

  const { data, error } = await supabase
    .from("resources")
    .insert({
      owner_id: user.id,
      course_id: courseId,
      title,
      kind: format.kind,
      detail: fileName,
      storage_path: storagePath,
      tags,
    })
    .select("id, course_id, title, kind, detail, external_url, tags, updated_at")
    .single();
  if (error) {
    if (error.code === "23505") {
      const { data: completed, error: completedError } = await supabase
        .from("resources")
        .select("id, course_id, title, kind, detail, external_url, tags, updated_at")
        .eq("owner_id", user.id)
        .eq("storage_path", storagePath)
        .maybeSingle();
      if (!completedError && completed) return NextResponse.json(toResource(completed as UploadedResourceRow));
      if (completedError) console.error("Could not load the completed resource after a duplicate upload request.", completedError);
    }
    console.error("Could not save uploaded resource metadata.", error);
    return NextResponse.json({ error: "Could not save the uploaded resource." }, { status: 500 });
  }

  return NextResponse.json(toResource(data as UploadedResourceRow), { status: 201 });
}
