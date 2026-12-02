import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, getAuthenticatedUser, isSupabaseConfigured } from "@/lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured for this deployment." }, { status: 503 });
  }
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: "Course not found." }, { status: 404 });

  const supabase = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "A JSON object is required." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "A valid JSON body is required." }, { status: 400 });
  }

  const updates: { title?: string; code?: string } = {};
  if (body.title !== undefined) {
    if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 150) {
      return NextResponse.json({ error: "Course title must be between 1 and 150 characters." }, { status: 400 });
    }
    updates.title = body.title.trim();
  }
  if (body.code !== undefined) {
    if (typeof body.code !== "string" || !body.code.trim() || body.code.trim().length > 50) {
      return NextResponse.json({ error: "Course code must be between 1 and 50 characters." }, { status: 400 });
    }
    updates.code = body.code.trim();
  }
  if (!Object.keys(updates).length) {
    return NextResponse.json({ error: "At least one course field must be provided." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("courses")
    .update(updates)
    .eq("id", id)
    .eq("owner_id", user.id)
    .select("id, catalog_course_id, title, code, color, level, semester, prerequisite, ltp, units, status, sort_order")
    .maybeSingle();
  if (error) {
    console.error("Could not update a course.", error);
    return NextResponse.json({ error: "Could not update the course." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Course not found." }, { status: 404 });
  return NextResponse.json({
    id: data.id,
    catalogCourseId: data.catalog_course_id,
    title: data.title,
    code: data.code,
    color: data.color,
    level: data.level,
    semester: data.semester,
    prerequisite: data.prerequisite,
    ltp: data.ltp,
    units: data.units,
    status: data.status,
    sortOrder: data.sort_order,
  });
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured for this deployment." }, { status: 503 });
  }
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: "Course not found." }, { status: 404 });

  const supabase = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { count, error: resourceError } = await supabase
    .from("resources")
    .select("id", { count: "exact", head: true })
    .eq("course_id", id);
  if (resourceError) {
    console.error("Could not check resources before deleting a course.", resourceError);
    return NextResponse.json({ error: "Could not delete the course." }, { status: 500 });
  }
  if (count) {
    return NextResponse.json({ error: "Move or delete this course's resources before deleting the course." }, { status: 409 });
  }

  const { data, error } = await supabase
    .from("courses")
    .delete()
    .eq("id", id)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("Could not delete a course.", error);
    return NextResponse.json({ error: "Could not delete the course." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Course not found." }, { status: 404 });
  return NextResponse.json({ success: true });
}
