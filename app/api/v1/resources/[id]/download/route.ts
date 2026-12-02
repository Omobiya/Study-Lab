import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, getAuthenticatedUser, isSupabaseConfigured } from "@/lib/supabase/server";
import { RESOURCE_STORAGE_BUCKET } from "@/lib/resource-files";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const downloadUrlLifetimeSeconds = 60;

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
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
    console.error("Could not load resource metadata for download.", resourceError);
    return NextResponse.json({ error: "Could not prepare the resource download." }, { status: 500 });
  }
  if (!resource?.storage_path) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

  const { data, error } = await supabase.storage
    .from(RESOURCE_STORAGE_BUCKET)
    .createSignedUrl(resource.storage_path, downloadUrlLifetimeSeconds, { download: true });
  if (error) {
    console.error("Could not create a signed resource download URL.", error);
    return NextResponse.json({ error: "Could not prepare the resource download." }, { status: 500 });
  }

  return NextResponse.json({
    url: data.signedUrl,
    expiresInSeconds: downloadUrlLifetimeSeconds,
  }, {
    headers: { "Cache-Control": "no-store" },
  });
}
