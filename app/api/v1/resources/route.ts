import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, getAuthenticatedUser, isSupabaseConfigured } from "@/lib/supabase/server";
import { normalizeResourceTags } from "@/lib/resource-files";

type ResourceRow = {
  id: string;
  course_id: string;
  title: string;
  kind: "LINK" | "PDF" | "DOC" | "PPT";
  detail: string;
  external_url: string | null;
  tags: string[];
  updated_at: string;
};

function isValidHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password;
  } catch {
    return false;
  }
}

function toResource(row: ResourceRow, saved: boolean) {
  return {
    id: row.id,
    courseId: row.course_id,
    title: row.title,
    kind: row.kind,
    detail: row.detail,
    externalUrl: row.external_url,
    tags: row.tags,
    updatedAt: row.updated_at,
    saved,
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

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured for this deployment." }, { status: 503 });
  }
  const supabase = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const [{ data: rows, error }, { data: savedRows, error: savedError }] = await Promise.all([
    supabase
      .from("resources")
      .select("id, course_id, title, kind, detail, external_url, tags, updated_at")
      .order("updated_at", { ascending: false }),
    supabase.from("saved_resources").select("resource_id").eq("user_id", user.id),
  ]);
  if (error || savedError) {
    console.error("Could not load resources.", error ?? savedError);
    return NextResponse.json({ error: "Could not load your resources." }, { status: 500 });
  }
  const savedIds = new Set((savedRows ?? []).map((row) => row.resource_id));
  return NextResponse.json((rows as ResourceRow[]).map((row) => toResource(row, savedIds.has(row.id))));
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
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const courseId = typeof body.courseId === "string" ? body.courseId : "";
  const urlValue = typeof body.externalUrl === "string" ? body.externalUrl.trim() : "";
  const tags = body.tags === undefined ? [] : normalizeResourceTags(body.tags);
  if (!title || title.length > 255 || !courseId) {
    return NextResponse.json({ error: "Resource title (up to 255 characters) and course are required." }, { status: 400 });
  }
  if (body.kind !== "LINK") {
    return NextResponse.json({ error: "Only external links are supported in Phase 1." }, { status: 400 });
  }
  if (!urlValue || urlValue.length > 2048 || !isValidHttpUrl(urlValue)) {
    return NextResponse.json({ error: "Enter a valid HTTP or HTTPS link without embedded credentials." }, { status: 400 });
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
    console.error("Could not verify the resource course.", courseError);
    return NextResponse.json({ error: "Could not create the resource." }, { status: 500 });
  }
  if (!course) return NextResponse.json({ error: "Course not found." }, { status: 404 });

  const normalizedUrl = new URL(urlValue).toString();
  const { data, error } = await supabase
    .from("resources")
    .insert({
      owner_id: user.id,
      course_id: courseId,
      title,
      kind: "LINK",
      detail: new URL(normalizedUrl).hostname,
      external_url: normalizedUrl,
      tags,
    })
    .select("id, course_id, title, kind, detail, external_url, tags, updated_at")
    .single();
  if (error) {
    console.error("Could not create a resource.", error);
    return NextResponse.json({ error: "Could not create the resource." }, { status: 500 });
  }
  return NextResponse.json(toResource(data as ResourceRow, false), { status: 201 });
}
