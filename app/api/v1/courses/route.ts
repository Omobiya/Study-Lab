import { NextRequest, NextResponse } from "next/server";
import { CURRICULUM_COURSES } from "@/lib/curriculum";
import { createSupabaseServerClient, getAuthenticatedUser, isSupabaseConfigured } from "@/lib/supabase/server";

type CourseRow = {
  id: string;
  catalog_course_id: string | null;
  title: string;
  code: string;
  color: string;
  level: number | null;
  semester: number | null;
  prerequisite: string | null;
  ltp: string | null;
  units: number | null;
  status: "C" | "E" | null;
  sort_order: number | null;
};

function toCourse(row: CourseRow) {
  return {
    id: row.id,
    catalogCourseId: row.catalog_course_id,
    title: row.title,
    code: row.code,
    color: row.color,
    level: row.level,
    semester: row.semester,
    prerequisite: row.prerequisite,
    ltp: row.ltp,
    units: row.units,
    status: row.status,
    sortOrder: row.sort_order,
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
  let courses: ReturnType<typeof toCourse>[] = [];
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const user = await getAuthenticatedUser(supabase);
    if (user) {
      const { data, error } = await supabase
        .from("courses")
        .select("id, catalog_course_id, title, code, color, level, semester, prerequisite, ltp, units, status, sort_order")
        .order("level", { ascending: true, nullsFirst: false })
        .order("semester", { ascending: true, nullsFirst: false })
        .order("sort_order", { ascending: true, nullsFirst: false })
        .order("title", { ascending: true });
      if (error) {
        console.error("Could not load personal courses.", error);
        return NextResponse.json({ error: "Could not load courses." }, { status: 500 });
      }
      courses = (data as CourseRow[]).map(toCourse);
    }
  }
  return NextResponse.json({ catalog: CURRICULUM_COURSES, courses });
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

  const catalogCourseId = typeof body.catalogCourseId === "string" ? body.catalogCourseId : null;
  const catalogCourse = catalogCourseId
    ? CURRICULUM_COURSES.find((course) => course.id === catalogCourseId)
    : null;
  if (catalogCourseId && !catalogCourse) {
    return NextResponse.json({ error: "Curriculum course not found." }, { status: 404 });
  }

  const title = catalogCourse?.title ?? (typeof body.title === "string" ? body.title.trim() : "");
  const code = catalogCourse?.code ?? (typeof body.code === "string" ? body.code.trim() : "");
  if (!title || title.length > 150 || !code || code.length > 50) {
    return NextResponse.json({ error: "Course title (up to 150 characters) and code (up to 50 characters) are required." }, { status: 400 });
  }

  if (catalogCourse) {
    const { data: existing, error: existingError } = await supabase
      .from("courses")
      .select("id, catalog_course_id, title, code, color, level, semester, prerequisite, ltp, units, status, sort_order")
      .eq("owner_id", user.id)
      .eq("catalog_course_id", catalogCourse.id)
      .maybeSingle();
    if (existingError) {
      console.error("Could not check whether the curriculum course is already added.", existingError);
      return NextResponse.json({ error: "Could not add the course." }, { status: 500 });
    }
    if (existing) return NextResponse.json(toCourse(existing as CourseRow));
  }

  const row = {
    owner_id: user.id,
    catalog_course_id: catalogCourse?.id ?? null,
    title,
    code,
    color: catalogCourse?.color ?? "#76bba9",
    level: catalogCourse?.level ?? null,
    semester: catalogCourse?.semester ?? null,
    prerequisite: catalogCourse?.prerequisite ?? null,
    ltp: catalogCourse?.ltp ?? null,
    units: catalogCourse?.units ?? null,
    status: catalogCourse?.status ?? null,
    sort_order: catalogCourse?.sortOrder ?? null,
  };
  const { data, error } = await supabase
    .from("courses")
    .insert(row)
    .select("id, catalog_course_id, title, code, color, level, semester, prerequisite, ltp, units, status, sort_order")
    .single();
  if (error) {
    console.error("Could not create a course.", error);
    return NextResponse.json({ error: "Could not create the course." }, { status: 500 });
  }
  return NextResponse.json(toCourse(data as CourseRow), { status: 201 });
}
