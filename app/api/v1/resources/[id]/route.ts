import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, getAuthenticatedUser, isSupabaseConfigured } from "@/lib/supabase/server";
import { normalizeResourceTags, RESOURCE_STORAGE_BUCKET } from "@/lib/resource-files";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password;
  } catch {
    return false;
  }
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

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured for this deployment." }, { status: 503 });
  }
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

  const supabase = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await readBody(request);
  if (!body) return NextResponse.json({ error: "A valid JSON body is required." }, { status: 400 });

  const { data: existing, error: existingError } = await supabase
    .from("resources")
    .select("id")
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (existingError) {
    console.error("Could not verify resource ownership.", existingError);
    return NextResponse.json({ error: "Could not update the resource." }, { status: 500 });
  }
  if (!existing) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

  if (typeof body.saved === "boolean" && Object.keys(body).length === 1) {
    if (body.saved) {
      const { error } = await supabase.from("saved_resources").upsert(
        { user_id: user.id, resource_id: id },
        { onConflict: "user_id,resource_id", ignoreDuplicates: true },
      );
      if (error) {
        console.error("Could not save a resource.", error);
        return NextResponse.json({ error: "Could not update the saved resource." }, { status: 500 });
      }
    } else {
      const { error } = await supabase
        .from("saved_resources")
        .delete()
        .eq("user_id", user.id)
        .eq("resource_id", id);
      if (error) {
        console.error("Could not unsave a resource.", error);
        return NextResponse.json({ error: "Could not update the saved resource." }, { status: 500 });
      }
    }
    return NextResponse.json({ id, saved: body.saved });
  }

  const updates: { title?: string; external_url?: string; detail?: string; tags?: string[] } = {};
  if (body.title !== undefined) {
    if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 255) {
      return NextResponse.json({ error: "Resource title must be between 1 and 255 characters." }, { status: 400 });
    }
    updates.title = body.title.trim();
  }
  if (body.externalUrl !== undefined) {
    if (typeof body.externalUrl !== "string" || body.externalUrl.trim().length > 2048 || !isValidHttpUrl(body.externalUrl.trim())) {
      return NextResponse.json({ error: "Enter a valid HTTP or HTTPS link without embedded credentials." }, { status: 400 });
    }
    updates.external_url = new URL(body.externalUrl.trim()).toString();
    updates.detail = new URL(updates.external_url).hostname;
  }
  if (body.tags !== undefined) {
    const tags = normalizeResourceTags(body.tags);
    if (!tags) return NextResponse.json({ error: "Provide up to five tags, each no longer than 32 characters." }, { status: 400 });
    updates.tags = tags;
  }
  if (!Object.keys(updates).length || Object.keys(body).some((key) => !["title", "externalUrl", "tags"].includes(key))) {
    return NextResponse.json({ error: "Provide only title, externalUrl, or tags to update." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("resources")
    .update(updates)
    .eq("id", id)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("Could not update a resource.", error);
    return NextResponse.json({ error: "Could not update the resource." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  return NextResponse.json({ id, success: true });
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured for this deployment." }, { status: 503 });
  }
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

  const supabase = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { data: resource, error: resourceError } = await supabase
    .from("resources")
    .select("storage_path")
    .eq("id", id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (resourceError) {
    console.error("Could not load a resource before deleting it.", resourceError);
    return NextResponse.json({ error: "Could not delete the resource." }, { status: 500 });
  }
  if (!resource) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

  if (resource.storage_path) {
    const { error: storageError } = await supabase.storage
      .from(RESOURCE_STORAGE_BUCKET)
      .remove([resource.storage_path]);
    if (storageError) {
      console.error("Could not remove a resource file from private storage.", storageError);
      return NextResponse.json({ error: "Could not delete the resource file." }, { status: 500 });
    }
  }

  const { data, error } = await supabase
    .from("resources")
    .delete()
    .eq("id", id)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("Could not delete a resource.", error);
    return NextResponse.json({ error: "Could not delete the resource." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  return NextResponse.json({ success: true });
}
