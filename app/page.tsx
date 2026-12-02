"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Bookmark,
  BookOpen,
  ChevronRight,
  Clock3,
  Download,
  FolderPlus,
  GraduationCap,
  Link2,
  Menu,
  Microscope,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { CURRICULUM_COURSES } from "@/lib/curriculum";
import {
  getResourceUploadFormat,
  isResourceFileSizeValid,
  normalizeResourceTags,
  RESOURCE_STORAGE_BUCKET,
} from "@/lib/resource-files";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type Course = {
  id: string;
  catalogCourseId?: string | null;
  title: string;
  code: string;
  color: string;
  level?: number | null;
  semester?: number | null;
  prerequisite?: string | null;
  ltp?: string | null;
  units?: number | null;
  status?: "C" | "E" | null;
  sortOrder?: number | null;
};

type Resource = {
  id: string;
  title: string;
  courseId: string;
  kind: "PDF" | "LINK" | "DOC" | "PPT";
  detail: string;
  externalUrl?: string | null;
  updatedAt: string;
  tags: string[];
  saved: boolean;
};

type ResourceSubmission =
  | { source: "link"; title: string; courseId: string; externalUrl: string; tags: string[] }
  | { source: "file"; title: string; courseId: string; file: File; tags: string[] };

const starterResources: Resource[] = [];

async function loadDashboard() {
  const authResponse = await fetch("/api/v1/auth");
  if (!authResponse.ok) throw new Error("Could not check your StudyHub session.");
  const authData = await authResponse.json() as {
    user: { id: string; name: string; email: string } | null;
    configured: boolean;
  };
  const [courseResponse, resourceResponse] = await Promise.all([
    fetch("/api/v1/courses"),
    authData.user ? fetch("/api/v1/resources") : Promise.resolve(null),
  ]);
  if (!courseResponse.ok) throw new Error("Could not load courses.");
  if (authData.user && !resourceResponse?.ok) throw new Error("Could not load your resources.");

  const courseData = await courseResponse.json() as { catalog: Course[]; courses: Course[] };
  return {
    user: authData.user,
    configured: authData.configured,
    catalog: courseData.catalog,
    courses: courseData.courses,
    resources: resourceResponse?.ok ? await resourceResponse.json() as Resource[] : [],
  };
}

export default function Home() {
  const [signedIn, setSignedIn] = useState(false);
  const [userName, setUserName] = useState("Student");
  const [authMode, setAuthMode] = useState<"signin" | "signup" | "reset">("signin");
  const [authOpen, setAuthOpen] = useState(false);
  const [supabaseConfigured, setSupabaseConfigured] = useState(true);
  const [catalogCourses, setCatalogCourses] = useState<Course[]>(CURRICULUM_COURSES);
  const [courses, setCourses] = useState<Course[]>([]);
  const [resources, setResources] = useState<Resource[]>(starterResources);
  const [pageError, setPageError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [activeCourse, setActiveCourse] = useState("all");
  const [query, setQuery] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [editingResource, setEditingResource] = useState<Resource | null>(null);
  const [modal, setModal] = useState<"course" | "resource" | null>(null);
  const [resourceView, setResourceView] = useState<"all" | "saved">("all");
  const [kindFilter, setKindFilter] = useState<"ALL" | Resource["kind"]>("ALL");
  const [tagFilter, setTagFilter] = useState("ALL");
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    let active = true;
    loadDashboard().then((data) => {
      if (!active) return;
      setSignedIn(Boolean(data.user));
      setUserName(data.user?.name ?? "Student");
      setSupabaseConfigured(data.configured);
      setCatalogCourses(data.catalog);
      setCourses(data.courses);
      setResources(data.resources);
    }).catch((error: unknown) => {
      if (active) setPageError(error instanceof Error ? error.message : "Could not load StudyHub.");
    });
    return () => { active = false; };
  }, []);

  async function refreshDashboard() {
    const data = await loadDashboard();
    setSignedIn(Boolean(data.user));
    setUserName(data.user?.name ?? "Student");
    setSupabaseConfigured(data.configured);
    setCatalogCourses(data.catalog);
    setCourses(data.courses);
    setResources(data.resources);
  }

  const courseTiles = [
    ...catalogCourses.map((catalogCourse) => {
      const personal = courses.find((course) => course.catalogCourseId === catalogCourse.id);
      return personal ? { ...catalogCourse, ...personal } : catalogCourse;
    }),
    ...courses.filter((course) => !course.catalogCourseId),
  ];

  const courseName = (courseId: string) =>
    courseTiles.find((course) => course.id === courseId)?.title ?? "General";

  const visibleResources = resources.filter((resource) => {
    const matchesCourse = activeCourse === "all" || resource.courseId === activeCourse;
    const matchesView = resourceView === "all" || resource.saved;
    const matchesKind = kindFilter === "ALL" || resource.kind === kindFilter;
    const matchesTag = tagFilter === "ALL" || resource.tags.includes(tagFilter);
    const haystack = `${resource.title} ${courseName(resource.courseId)} ${resource.externalUrl ?? ""} ${resource.tags.join(" ")}`.toLowerCase();
    return matchesCourse && matchesView && matchesKind && matchesTag && haystack.includes(query.toLowerCase());
  });

  async function handleAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const mode = authMode === "reset" ? "reset-password" : authMode;
    try {
      const response = await fetch("/api/v1/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          name: String(data.get("name") ?? ""),
          email: String(data.get("email")),
          ...(authMode !== "reset" ? { password: String(data.get("password")) } : {}),
        }),
      });
      const result = await response.json() as { error?: string; confirmationRequired?: boolean };
      if (!response.ok) {
        setPageError(result.error ?? "Could not sign in.");
        return;
      }
      if (authMode === "reset") {
        setAuthMessage("If an account exists for this email, a password-reset link will arrive shortly.");
        setAuthOpen(false);
        setPageError("");
        return;
      }
      if (result.confirmationRequired) {
        setAuthMessage("Check your email to confirm your account, then return here to sign in.");
        setAuthOpen(false);
        setPageError("");
        return;
      }
      await refreshDashboard();
      setPageError("");
      setAuthMessage("");
      setAuthOpen(false);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not load your account.");
    }
  }

  async function signOut() {
    try {
      const response = await fetch("/api/v1/auth", { method: "DELETE" });
      if (!response.ok) throw new Error("Could not sign out.");
      setAccountMenuOpen(false);
      setSignedIn(false);
      setUserName("Student");
      setResources([]);
      await refreshDashboard();
      setPageError("");
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  async function updateProfile(fullName: string) {
    const response = await fetch("/api/v1/auth", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName }),
    });
    const result = await response.json() as { fullName?: string; error?: string };
    if (!response.ok || !result.fullName) throw new Error(result.error ?? "Could not update your profile.");
    setUserName(result.fullName);
    setProfileOpen(false);
    setPageError("");
  }

  async function updateCourse(course: Course, title: string, code: string) {
    const response = await fetch(`/api/v1/courses/${encodeURIComponent(course.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, code }),
    });
    const result = await response.json() as Course & { error?: string };
    if (!response.ok) throw new Error(result.error ?? "Could not update the course.");
    setCourses((current) => current.map((item) => item.id === course.id ? result : item));
    setEditingCourse(null);
    setPageError("");
  }

  async function deleteCourse(course: Course) {
    if (!window.confirm(`Delete the empty course folder "${course.title}"? Courses with resources cannot be deleted.`)) return;
    try {
      const response = await fetch(`/api/v1/courses/${encodeURIComponent(course.id)}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not delete the course.");
      setCourses((current) => current.filter((item) => item.id !== course.id));
      setActiveCourse("all");
      setPageError("");
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not delete the course.");
    }
  }

  async function updateResource(resource: Resource, title: string, tags: string[], externalUrl?: string) {
    const normalizedExternalUrl = resource.kind === "LINK" && externalUrl
      ? new URL(externalUrl).toString()
      : undefined;
    const response = await fetch(`/api/v1/resources/${encodeURIComponent(resource.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        tags,
        ...(resource.kind === "LINK" ? { externalUrl: normalizedExternalUrl } : {}),
      }),
    });
    const result = await response.json() as { error?: string };
    if (!response.ok) throw new Error(result.error ?? "Could not update the resource.");
    setResources((current) => current.map((item) => item.id === resource.id
      ? {
          ...item,
          title,
          tags,
          ...(normalizedExternalUrl
            ? { externalUrl: normalizedExternalUrl, detail: new URL(normalizedExternalUrl).hostname }
            : {}),
          updatedAt: new Date().toISOString(),
        }
      : item));
    setEditingResource(null);
    setPageError("");
  }

  async function deleteResource(resource: Resource) {
    if (!window.confirm(`Delete "${resource.title}"? This also removes its uploaded file.`)) return;
    try {
      const response = await fetch(`/api/v1/resources/${encodeURIComponent(resource.id)}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not delete the resource.");
      setResources((current) => current.filter((item) => item.id !== resource.id));
      setPageError("");
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not delete the resource.");
    }
  }

  async function addCatalogCourse(course: Course) {
    if (!signedIn) {
      setAuthMode("signin");
      setAuthOpen(true);
      return;
    }
    const existing = courses.find((item) => item.catalogCourseId === course.id);
    if (existing) {
      setActiveCourse(existing.id);
      return;
    }
    try {
      const response = await fetch("/api/v1/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogCourseId: course.id }),
      });
      const result = await response.json() as Course & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not add the course.");
      setCourses((current) => [...current, result]);
      setActiveCourse(result.id);
      setPageError("");
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not add the course.");
    }
  }

  async function downloadResource(resource: Resource) {
    try {
      const response = await fetch(`/api/v1/resources/${encodeURIComponent(resource.id)}/download`);
      const result = await response.json() as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "Could not prepare the resource download.");
      window.location.assign(result.url);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not download the resource.");
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_#fff7df_0,_#f7f7f2_260px,_#f7f7f2_100%)] text-[#18241f]">
      <header className="sticky top-0 z-30 border-b border-white/70 bg-[#fbfbf7]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between px-5 lg:px-10">
          <button className="flex items-center gap-3" onClick={() => setActiveCourse("all")} aria-label="Go to dashboard">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#1f5140] text-white">
              <BookOpen size={21} strokeWidth={2.2} />
            </span>
            <span className="text-xl font-bold tracking-tight">StudyHub</span>
          </button>

          <nav aria-label="Main navigation" className="hidden items-center gap-8 text-sm font-semibold md:flex">
            <button onClick={() => { setActiveCourse("all"); setResourceView("all"); }} className={resourceView === "all" ? "text-[#1f5140]" : "text-[#657068]"}>Dashboard</button>
            <button onClick={() => { setResourceView("all"); document.getElementById("resources")?.scrollIntoView({ behavior: "smooth" }); }} className="text-[#657068] transition hover:text-[#1f5140]">My Resources</button>
            <button onClick={() => setResourceView("saved")} className={resourceView === "saved" ? "text-[#1f5140]" : "text-[#657068]"}>Saved</button>
            <a href="#features" className="text-[#657068] transition hover:text-[#1f5140]">Features</a>
          </nav>

          <div className="flex items-center gap-2">
            <button className="hidden h-10 w-10 place-items-center rounded-full border border-[#dde3d9] bg-white text-[#657068] sm:grid" aria-label="Notifications">
              <Bell size={18} />
            </button>
            {signedIn ? (
              <div className="relative">
                <button
                  onClick={() => setAccountMenuOpen((open) => !open)}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  className="flex h-10 items-center gap-2 rounded-full border border-[#dde3d9] bg-white px-2 pr-3 text-sm font-semibold"
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-[#dfece5] text-[#1f5140]"><User size={15} /></span>
                  <span className="max-w-[120px] truncate">{userName}</span>
                </button>
                {accountMenuOpen && (
                  <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-44 rounded-xl border border-[#dde3d9] bg-white p-1 shadow-xl">
                    <button
                      role="menuitem"
                      onClick={() => { setProfileOpen(true); setAccountMenuOpen(false); }}
                      className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-[#f2f4ef]"
                    >
                      Edit profile
                    </button>
                    <button
                      role="menuitem"
                      onClick={() => void signOut()}
                      className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-[#f2f4ef]"
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/login" className="inline-flex h-10 items-center rounded-full bg-[#1f5140] px-5 text-sm font-bold text-white">
                Sign in
              </Link>
            )}
            <button onClick={() => setMobileMenu(!mobileMenu)} className="grid h-10 w-10 place-items-center md:hidden" aria-label={mobileMenu ? "Close menu" : "Open menu"} aria-expanded={mobileMenu} aria-controls="mobile-navigation">
              {mobileMenu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        <nav id="mobile-navigation" aria-label="Mobile navigation" className={`${mobileMenu ? "flex" : "hidden"} flex-col gap-1 border-t border-[#dde3d9] px-5 py-4 md:hidden`}>
          <button onClick={() => { setActiveCourse("all"); setResourceView("all"); setMobileMenu(false); }} className="rounded-lg px-3 py-2 text-sm font-bold text-[#1f5140]">Dashboard</button>
          <button onClick={() => { setResourceView("all"); setMobileMenu(false); }} className="rounded-lg px-3 py-2 text-sm font-semibold">Resources</button>
          <button onClick={() => { setResourceView("saved"); setMobileMenu(false); }} className="rounded-lg px-3 py-2 text-sm font-semibold">Saved</button>
          <button onClick={() => { if (signedIn) setModal("course"); else setAuthOpen(true); setMobileMenu(false); }} className="rounded-lg px-3 py-2 text-sm font-semibold">Courses</button>
          <a href="#features" onClick={() => setMobileMenu(false)} className="rounded-lg px-3 py-2 text-sm font-semibold">Features</a>
        </nav>
      </header>

      <main className="mx-auto max-w-[1440px] px-5 py-8 lg:px-10 lg:py-10">
        {pageError && (
          <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {pageError}
          </p>
        )}
        {authMessage && (
          <p role="status" className="mb-5 rounded-xl border border-[#cbded2] bg-[#edf6f0] px-4 py-3 text-sm text-[#1f5140]">
            {authMessage}
          </p>
        )}
        {!supabaseConfigured && (
          <p role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Supabase Auth is not configured. Add the public Supabase URL and publishable key to enable accounts and private data.
          </p>
        )}
        <section className="relative mb-8 overflow-hidden rounded-[28px] bg-[#1f5140] px-6 py-7 text-white shadow-[0_18px_45px_rgba(31,81,64,.16)] sm:px-8 sm:py-8">
          <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#f7c95d]/25" />
          <div className="absolute bottom-[-65px] right-32 h-36 w-36 rounded-full bg-[#72bda2]/30" />
          <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <p className="mb-2 text-sm font-bold text-[#badcca]">Your learning space</p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-[42px]">Good morning, {userName.split(" ")[0]} <span aria-hidden="true">👋</span></h1>
              <p className="mt-2 text-sm text-[#dce9e2]">Pick up where you left off and keep learning.</p>
            </div>
            <button onClick={() => signedIn ? setModal("resource") : setAuthOpen(true)} className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#f7c95d] px-5 text-sm font-bold text-[#284637] shadow-[0_10px_24px_rgba(8,40,29,.18)] transition hover:-translate-y-0.5 hover:bg-[#ffd978]">
              <Plus size={18} /> Add resource
            </button>
          </div>
        </section>

        <section className="mb-10">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold">Biological Sciences Curriculum</h2>
              <p className="mt-1 text-sm text-[#89958e]">CCMAS curriculum · {catalogCourses.length} courses · Select a course to add it to your folders</p>
            </div>
            <button onClick={() => signedIn ? setModal("course") : setAuthOpen(true)} className="flex items-center gap-1 text-sm font-bold text-[#1f5140]">
              <FolderPlus size={17} /> New course
            </button>
          </div>
          {[100, 200, 300, 400].flatMap((level) => [1, 2].map((semester) => ({ level, semester }))).map(({ level, semester }) => {
            const sectionCourses = courseTiles.filter((course) => course.level === level && course.semester === semester);
            if (!sectionCourses.length) return null;
            const totalUnits = sectionCourses.reduce((total, course) => total + (course.units ?? 0), 0);
            return (
              <section key={`${level}-${semester}`} className="mb-8">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-base font-bold">{level} Level · {semester === 1 ? "First" : "Second"} Semester</h3>
                  <span className="text-xs font-semibold text-[#89958e]">
                    {sectionCourses.length} courses · {totalUnits} {totalUnits === 1 ? "unit" : "units"}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {sectionCourses.map((course) => (
                    <CourseCard
                      key={course.id}
                      course={course}
                      resourceCount={resources.filter((resource) => resource.courseId === course.id).length}
                      active={activeCourse === course.id}
                      onClick={() => {
                        const catalogId = course.catalogCourseId ?? (course.id.startsWith("curriculum-") ? course.id : null);
                        if (catalogId) void addCatalogCourse(catalogCourses.find((item) => item.id === catalogId) ?? course);
                        else setActiveCourse(course.id);
                      }}
                      actionLabel={course.catalogCourseId || course.id.startsWith("curriculum-")
                        ? courses.some((item) => item.catalogCourseId === (course.catalogCourseId ?? course.id))
                          ? "Open course folder"
                          : "Select to add to My Courses"
                        : undefined}
                    />
                  ))}
                </div>
              </section>
            );
          })}
          {courseTiles.some((course) => course.level == null) && (
            <section className="mb-8">
              <h3 className="mb-3 text-base font-bold">Other Courses</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {courseTiles.filter((course) => course.level == null).map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    resourceCount={resources.filter((resource) => resource.courseId === course.id).length}
                    active={activeCourse === course.id}
                    onClick={() => setActiveCourse(course.id)}
                  />
                ))}
              </div>
            </section>
          )}
        </section>

        <section id="resources">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-xl font-bold">{resourceView === "saved" ? "Saved Resources" : "Recent Resources"}</h2>
              <p className="mt-1 text-sm text-[#89958e]">{visibleResources.length} {visibleResources.length === 1 ? "resource" : "resources"} found</p>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1 sm:w-[280px]">
                <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9aa49d]" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search title, course or tag"
                  className="h-11 w-full rounded-xl border border-[#dde3d9] bg-white pl-10 pr-4 text-sm outline-none focus:border-[#1f5140]"
                />
              </div>
              <button
                onClick={() => setFiltersOpen(!filtersOpen)}
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${filtersOpen ? "border-[#1f5140] bg-[#eaf1ec] text-[#1f5140]" : "border-[#dde3d9] bg-white text-[#657068]"}`}
                aria-label="Toggle resource filters"
              >
                <SlidersHorizontal size={18} />
              </button>
            </div>
          </div>

          {filtersOpen && (
            <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-[#dde3d9] bg-white p-4 sm:flex-row">
              <label className="flex-1">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#89958e]">Resource type</span>
                <select value={kindFilter} onChange={(event) => setKindFilter(event.target.value as "ALL" | Resource["kind"])} className="h-10 w-full rounded-lg border border-[#dde3d9] bg-white px-3 text-sm outline-none">
                  <option value="ALL">All types</option>
                  <option value="PDF">PDF</option>
                  <option value="DOC">Document</option>
                  <option value="PPT">Presentation</option>
                  <option value="LINK">Link</option>
                </select>
              </label>
              <label className="flex-1">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#89958e]">Tag</span>
                <select value={tagFilter} onChange={(event) => setTagFilter(event.target.value)} className="h-10 w-full rounded-lg border border-[#dde3d9] bg-white px-3 text-sm outline-none">
                  <option value="ALL">All tags</option>
                  {[...new Set(resources.flatMap((resource) => resource.tags))].sort().map((tag) => <option key={tag} value={tag}>{tag}</option>)}
                </select>
              </label>
              <button
                onClick={() => { setKindFilter("ALL"); setTagFilter("ALL"); setQuery(""); }}
                className="self-end h-10 rounded-lg px-3 text-sm font-bold text-[#657068] hover:bg-[#f2f4ef]"
              >
                Clear
              </button>
            </div>
          )}

          {activeCourse !== "all" && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <button onClick={() => setActiveCourse("all")} className="rounded-full bg-[#dfece5] px-3 py-1.5 text-xs font-bold text-[#1f5140]">
                {courseName(activeCourse)} ×
              </button>
              {courses.find((course) => course.id === activeCourse) && (
                <>
                  <button
                    onClick={() => setEditingCourse(courses.find((course) => course.id === activeCourse) ?? null)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#dde3d9] bg-white px-3 py-1.5 text-xs font-bold text-[#657068] hover:text-[#1f5140]"
                  >
                    <Pencil size={12} /> Edit course
                  </button>
                  <button
                    onClick={() => {
                      const course = courses.find((item) => item.id === activeCourse);
                      if (course) void deleteCourse(course);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#f1d5d5] bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50"
                  >
                    <Trash2 size={12} /> Delete empty course
                  </button>
                </>
              )}
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-[#e1e5dd] bg-white">
            {visibleResources.length ? visibleResources.map((resource, index) => (
              <article key={resource.id} className={`flex items-center gap-4 px-4 py-4 sm:px-5 ${index ? "border-t border-[#edf0e9]" : ""}`}>
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] ${
                  resource.kind === "LINK"
                    ? "bg-[#eeeaff] text-[#7967bd]"
                    : resource.kind === "DOC"
                      ? "bg-[#ddeaf9] text-[#527da7]"
                      : "bg-[#fff0df] text-[#be7a35]"
                }`}>
                  {resource.kind === "LINK" ? <Link2 size={20} /> : <BookOpen size={20} />}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-bold">
                    {resource.externalUrl ? (
                      <a href={resource.externalUrl} target="_blank" rel="noreferrer" className="hover:text-[#1f5140]">
                        {resource.title}
                      </a>
                    ) : resource.kind !== "LINK" ? (
                      <button
                        type="button"
                        onClick={() => void downloadResource(resource)}
                        aria-label={`Download ${resource.title}`}
                        className="inline-flex items-center gap-2 text-left hover:text-[#1f5140] focus-visible:underline"
                      >
                        {resource.title}
                        <Download aria-hidden="true" size={15} />
                      </button>
                    ) : resource.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#89958e]">{courseName(resource.courseId)} • {resource.detail}</p>
                  {resource.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {resource.tags.map((tag) => (
                        <button
                          key={tag}
                          onClick={() => { setTagFilter(tag); setFiltersOpen(true); }}
                          className="rounded-full bg-[#eef2eb] px-2 py-1 text-[11px] font-bold text-[#657068]"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="hidden items-center gap-1 text-xs text-[#89958e] sm:flex">
                  <Clock3 size={14} /> {resource.updatedAt}
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setEditingResource(resource)}
                    className="grid h-8 w-8 place-items-center rounded-lg text-[#657068] hover:bg-[#f2f4ef] hover:text-[#1f5140]"
                    aria-label={`Edit ${resource.title}`}
                    title="Edit resource"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteResource(resource)}
                    className="grid h-8 w-8 place-items-center rounded-lg text-[#657068] hover:bg-red-50 hover:text-red-700"
                    aria-label={`Delete ${resource.title}`}
                    title="Delete resource"
                  >
                    <Trash2 size={15} />
                  </button>
                <button
                  onClick={async () => {
                    const saved = !resource.saved;
                    try {
                      const response = await fetch(`/api/v1/resources/${encodeURIComponent(resource.id)}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ saved }),
                      });
                      const result = await response.json() as { error?: string };
                      if (!response.ok) throw new Error(result.error ?? "Could not update the resource.");
                      setResources((current) => current.map((item) => item.id === resource.id ? { ...item, saved } : item));
                      setPageError("");
                    } catch (error) {
                      setPageError(error instanceof Error ? error.message : "Could not update the resource.");
                    }
                  }}
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${resource.saved ? "bg-[#dfece5] text-[#1f5140]" : "text-[#9aa49d] hover:bg-[#f2f4ef]"}`}
                  aria-label={resource.saved ? `Remove ${resource.title} from saved` : `Save ${resource.title}`}
                >
                  <Bookmark size={18} fill={resource.saved ? "currentColor" : "none"} />
                </button>
                </div>
              </article>
            )) : (
              <div className="grid min-h-48 place-items-center px-6 text-center">
                <div>
                  <Search className="mx-auto mb-3 text-[#aab3ac]" />
                  <p className="font-bold">No resources found</p>
                  <p className="mt-1 text-sm text-[#89958e]">Try a different course or search term.</p>
                </div>
              </div>
            )}
          </div>
        </section>

        <section
          id="features"
          aria-labelledby="features-heading"
          tabIndex={-1}
          className="mt-12 scroll-mt-24 rounded-[28px] border border-[#e1e5dd] bg-white p-6 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1f5140] sm:p-8"
        >
          <div className="max-w-2xl">
            <p className="mb-2 text-sm font-bold text-[#1f5140]">Study with less friction</p>
            <h2 id="features-heading" className="text-2xl font-bold tracking-tight">A study space built around your courses</h2>
            <p className="mt-2 text-sm leading-6 text-[#657068]">Keep your course materials organized, easy to find, and connected to your learning.</p>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl bg-[#f7f7f2] p-5">
              <BookOpen aria-hidden="true" className="mb-4 text-[#1f5140]" size={22} />
              <h3 className="font-bold">Keep courses together</h3>
              <p className="mt-2 text-sm leading-6 text-[#657068]">Browse the curriculum by level and semester, then keep resources organized with your course folders.</p>
            </article>
            <article className="rounded-2xl bg-[#f7f7f2] p-5">
              <Search aria-hidden="true" className="mb-4 text-[#1f5140]" size={22} />
              <h3 className="font-bold">Find what you need</h3>
              <p className="mt-2 text-sm leading-6 text-[#657068]">Search your resources by title, course, or tag and filter the list to get to useful materials faster.</p>
            </article>
            <article className="rounded-2xl bg-[#f7f7f2] p-5">
              <Bookmark aria-hidden="true" className="mb-4 text-[#1f5140]" size={22} />
              <h3 className="font-bold">Make it your study space</h3>
              <p className="mt-2 text-sm leading-6 text-[#657068]">Save helpful resources and manage the courses and materials in your StudyHub account.</p>
            </article>
          </div>
        </section>
      </main>

      {authOpen && (
        <Modal title={authMode === "signin" ? "Welcome back" : authMode === "signup" ? "Create your account" : "Reset your password"} onClose={() => setAuthOpen(false)}>
          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === "signup" && <Field name="name" label="Full name" type="text" placeholder="Alex Johnson" />}
            <Field name="email" label="Email address" type="email" placeholder="student@university.edu" />
            {authMode !== "reset" && <Field name="password" label="Password" type="password" placeholder="At least 8 characters" />}
            <button className="h-12 w-full rounded-xl bg-[#1f5140] text-sm font-bold text-white">
              {authMode === "signin" ? "Sign in" : authMode === "signup" ? "Create account" : "Send reset link"}
            </button>
            {authMode === "signin" && (
              <>
                <button type="button" onClick={() => setAuthMode("reset")} className="w-full text-center text-sm font-semibold text-[#657068]">
                  Forgot your password?
                </button>
                <button type="button" onClick={() => setAuthMode("signup")} className="w-full text-center text-sm font-semibold text-[#657068]">
                  New to StudyHub? Create an account
                </button>
              </>
            )}
            {authMode !== "signin" && (
              <button type="button" onClick={() => setAuthMode("signin")} className="w-full text-center text-sm font-semibold text-[#657068]">
                Back to sign in
              </button>
            )}
          </form>
        </Modal>
      )}

      {profileOpen && (
        <Modal title="Edit your profile" onClose={() => setProfileOpen(false)}>
          <ProfileForm initialName={userName} onSubmit={updateProfile} />
        </Modal>
      )}

      {editingCourse && (
        <Modal title="Edit course folder" onClose={() => setEditingCourse(null)}>
          <CourseEditForm course={editingCourse} onSubmit={(title, code) => updateCourse(editingCourse, title, code)} />
        </Modal>
      )}

      {editingResource && (
        <Modal title="Edit resource" onClose={() => setEditingResource(null)}>
          <ResourceEditForm
            resource={editingResource}
            onSubmit={(title, tags, externalUrl) => updateResource(editingResource, title, tags, externalUrl)}
          />
        </Modal>
      )}

      {modal === "course" && (
        <Modal title="Add a course folder" onClose={() => setModal(null)}>
          <CourseForm catalog={catalogCourses} onSubmit={async (course) => {
            try {
              const response = await fetch("/api/v1/courses", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(course),
              });
              const result = await response.json() as Course & { error?: string };
              if (!response.ok) throw new Error(result.error ?? "Could not create the course.");
              setCourses((current) => current.some((item) => item.id === result.id) ? current : [...current, result]);
              setPageError("");
              setModal(null);
            } catch (error) {
              setPageError(error instanceof Error ? error.message : "Could not create the course.");
            }
          }} />
        </Modal>
      )}

      {modal === "resource" && (
        <Modal title="Add a resource" onClose={() => setModal(null)}>
          <ResourceForm courses={courses} onSubmit={async (resource) => {
            let result: Resource;
            if (resource.source === "link") {
              const response = await fetch("/api/v1/resources", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  title: resource.title,
                  courseId: resource.courseId,
                  kind: "LINK",
                  externalUrl: resource.externalUrl,
                  tags: resource.tags,
                }),
              });
              const linkResult = await response.json() as Resource & { error?: string };
              if (!response.ok) throw new Error(linkResult.error ?? "Could not create the resource.");
              result = linkResult;
            } else {
              const format = getResourceUploadFormat(resource.file.name);
              if (!format) throw new Error("Choose a PDF, DOCX, PPTX, or TXT file.");
              const uploadResponse = await fetch("/api/v1/resources/upload", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  courseId: resource.courseId,
                  title: resource.title,
                  fileName: resource.file.name,
                  contentType: format.contentType,
                  fileSize: resource.file.size,
                }),
              });
              const upload = await uploadResponse.json() as {
                storagePath?: string;
                token?: string;
                error?: string;
              };
              if (!uploadResponse.ok || !upload.storagePath || !upload.token) {
                throw new Error(upload.error ?? "Could not prepare the file upload.");
              }

              const supabase = createSupabaseBrowserClient();
              const { error: storageError } = await supabase.storage
                .from(RESOURCE_STORAGE_BUCKET)
                .uploadToSignedUrl(upload.storagePath, upload.token, resource.file, {
                  contentType: format.contentType,
                });
              if (storageError) throw new Error(storageError.message);

              const completeResponse = await fetch("/api/v1/resources/upload/complete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  storagePath: upload.storagePath,
                  title: resource.title,
                  fileName: resource.file.name,
                  tags: resource.tags,
                }),
              });
              const completedResource = await completeResponse.json() as Resource & { error?: string };
              if (!completeResponse.ok) {
                throw new Error(completedResource.error ?? "Could not save the uploaded resource.");
              }
              result = completedResource;
            }
            setResources((current) => [result, ...current]);
            setPageError("");
            setModal(null);
          }} />
        </Modal>
      )}
    </div>
  );
}

function CourseCard({
  course,
  resourceCount,
  active,
  onClick,
  actionLabel,
}: {
  course: Course;
  resourceCount: number;
  active: boolean;
  onClick: () => void;
  actionLabel?: string;
}) {
  const palette = course.status === "E"
    ? { card: "bg-[#fff8e8]", icon: "bg-[#ffe9b9] text-[#9a6b20]", badge: "bg-[#ffe9b9] text-[#9a6b20]" }
    : course.level === 100
      ? { card: "bg-[#fff5df]", icon: "bg-[#ffe2a6] text-[#b47a20]", badge: "bg-[#dfeee8] text-[#4d806f]" }
      : course.level === 200
        ? { card: "bg-[#eef0ff]", icon: "bg-[#dfe3ff] text-[#626ba8]", badge: "bg-[#dfeee8] text-[#4d806f]" }
        : course.level === 400
          ? { card: "bg-[#fff0f3]", icon: "bg-[#ffdbe5] text-[#b95a73]", badge: "bg-[#dfeee8] text-[#4d806f]" }
          : { card: "bg-[#edf8f4]", icon: "bg-[#d7eee7] text-[#4d927d]", badge: "bg-[#dfeee8] text-[#4d806f]" };

  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`group rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_rgba(42,65,52,.1)] ${palette.card} ${
        active ? "border-[#1f5140] ring-2 ring-[#1f5140]/10" : "border-white/80"
      }`}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${palette.icon}`}>
          {course.level != null && course.level >= 300 ? <Microscope size={20} /> : <GraduationCap size={20} />}
        </span>
        {course.status && (
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${palette.badge}`}>
            {course.status === "E" ? "Elective" : "Core"}
          </span>
        )}
      </div>
      <p className="text-xs font-bold uppercase tracking-[.12em] text-[#8d9991]">{course.code}</p>
      <div className="mt-1 flex items-start justify-between gap-2">
        <h4 className="text-sm font-bold leading-snug">{course.title}</h4>
        <ChevronRight size={17} className="mt-0.5 shrink-0 text-[#9aa49d] transition group-hover:translate-x-1" />
      </div>
      {course.level != null && (
        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#18241f]/10 pt-3 text-xs">
          <div className="col-span-2 flex justify-between gap-3">
            <dt className="shrink-0 text-[#89958e]">Pre-requisite</dt>
            <dd className="text-right font-medium">{course.prerequisite || "None"}</dd>
          </div>
          <div>
            <dt className="text-[#89958e]">L-T-P</dt>
            <dd className="mt-0.5 font-bold">{course.ltp}</dd>
          </div>
          <div>
            <dt className="text-[#89958e]">Units</dt>
            <dd className="mt-0.5 font-bold">{course.units}</dd>
          </div>
        </dl>
      )}
      <p className="mt-3 text-[11px] font-semibold text-[#89958e]">
        {actionLabel ?? `${resourceCount} ${resourceCount === 1 ? "resource" : "resources"}`}
      </p>
    </button>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#132019]/35 px-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <h2 id="modal-title" className="text-xl font-bold">{title}</h2>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-[#f2f4ef] text-[#657068]" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ name, label, type, placeholder }: { name: string; label: string; type: string; placeholder: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-[#657068]">{label}</span>
      <input name={name} required type={type} placeholder={placeholder} className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
    </label>
  );
}

function CourseForm({
  catalog,
  onSubmit,
}: {
  catalog: Course[];
  onSubmit: (course: { catalogCourseId: string } | { title: string; code: string }) => void;
}) {
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const catalogCourseId = String(data.get("catalogCourseId") ?? "");
    if (catalogCourseId) {
      onSubmit({ catalogCourseId });
    } else {
      onSubmit({
        title: String(data.get("title") ?? ""),
        code: String(data.get("code") ?? ""),
      });
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-[#657068]">Add a CCMAS course</span>
        <select name="catalogCourseId" defaultValue="" className="h-12 w-full rounded-xl border border-[#dde3d9] bg-white px-4 outline-none focus:border-[#1f5140]">
          <option value="">Or create a custom course below</option>
          {catalog.map((course) => <option key={course.id} value={course.id}>{course.code} · {course.title}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-[#657068]">Course name</span>
        <input name="title" maxLength={150} placeholder="Organic Chemistry" className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
      </label>
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-[#657068]">Course code</span>
        <input name="code" maxLength={50} placeholder="CHEM 221" className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
      </label>
      <button className="h-12 w-full rounded-xl bg-[#1f5140] text-sm font-bold text-white">Add course folder</button>
    </form>
  );
}

function ProfileForm({ initialName, onSubmit }: { initialName: string; onSubmit: (fullName: string) => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      await onSubmit(String(formData.get("fullName") ?? "").trim());
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not update your profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-[#657068]">Full name</span>
        <input
          name="fullName"
          required
          maxLength={150}
          defaultValue={initialName}
          autoComplete="name"
          className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]"
        />
      </label>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      <button disabled={saving} className="h-12 w-full rounded-xl bg-[#1f5140] text-sm font-bold text-white disabled:opacity-60">
        {saving ? "Saving..." : "Save profile"}
      </button>
    </form>
  );
}

function CourseEditForm({ course, onSubmit }: { course: Course; onSubmit: (title: string, code: string) => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      await onSubmit(
        String(formData.get("title") ?? "").trim(),
        String(formData.get("code") ?? "").trim(),
      );
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not update the course.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-[#657068]">Course name</span>
        <input name="title" required maxLength={150} defaultValue={course.title} className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
      </label>
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-[#657068]">Course code</span>
        <input name="code" required maxLength={50} defaultValue={course.code} className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
      </label>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      <button disabled={saving} className="h-12 w-full rounded-xl bg-[#1f5140] text-sm font-bold text-white disabled:opacity-60">
        {saving ? "Saving..." : "Save course"}
      </button>
    </form>
  );
}

function ResourceEditForm({
  resource,
  onSubmit,
}: {
  resource: Resource;
  onSubmit: (title: string, tags: string[], externalUrl?: string) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const title = String(formData.get("title") ?? "").trim();
    const tags = normalizeResourceTags(String(formData.get("tags") ?? "").split(","));
    if (!tags) {
      setError("Use up to five tags, each no longer than 32 characters.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await onSubmit(
        title,
        tags,
        resource.kind === "LINK" ? String(formData.get("externalUrl") ?? "").trim() : undefined,
      );
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not update the resource.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-[#657068]">Resource title</span>
        <input name="title" required maxLength={255} defaultValue={resource.title} className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
      </label>
      {resource.kind === "LINK" && (
        <label className="block">
          <span className="mb-2 block text-sm font-bold text-[#657068]">Link URL</span>
          <input name="externalUrl" required type="url" maxLength={2048} defaultValue={resource.externalUrl ?? ""} className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
        </label>
      )}
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-[#657068]">Tags</span>
        <input name="tags" defaultValue={resource.tags.join(", ")} className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
        <span className="mt-1.5 block text-xs text-[#89958e]">Use up to five comma-separated tags.</span>
      </label>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      <button disabled={saving} className="h-12 w-full rounded-xl bg-[#1f5140] text-sm font-bold text-white disabled:opacity-60">
        {saving ? "Saving..." : "Save resource"}
      </button>
    </form>
  );
}

function ResourceForm({
  courses,
  onSubmit,
}: {
  courses: Course[];
  onSubmit: (resource: ResourceSubmission) => Promise<void>;
}) {
  const [source, setSource] = useState<"link" | "file">("link");
  const [file, setFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const courseId = String(data.get("course") ?? "");
    const tags = normalizeResourceTags(String(data.get("tags") ?? "").split(","));
    if (!tags) {
      setFormError("Use up to five tags, each no longer than 32 characters.");
      return;
    }

    let resource: ResourceSubmission;
    if (source === "file") {
      if (!file) {
        setFormError("Choose a file to upload.");
        return;
      }
      if (!getResourceUploadFormat(file.name)) {
        setFormError("Choose a PDF, DOCX, PPTX, or TXT file.");
        return;
      }
      if (!isResourceFileSizeValid(file.size)) {
        setFormError("Files must be between 1 byte and 25 MB.");
        return;
      }
      resource = { source, title, courseId, file, tags };
    } else {
      resource = {
        source,
        title,
        courseId,
        externalUrl: String(data.get("externalUrl") ?? "").trim(),
        tags,
      };
    }

    setFormError("");
    setIsSubmitting(true);
    try {
      await onSubmit(resource);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not add the resource.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {!courses.length && (
        <p className="rounded-xl bg-[#fff8e8] px-4 py-3 text-sm text-[#7a5a20]">
          Add a course folder before saving resources.
        </p>
      )}
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-bold text-[#657068]">Resource source</legend>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="source" value="link" checked={source === "link"} onChange={() => setSource("link")} />
            External link
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="radio" name="source" value="file" checked={source === "file"} onChange={() => setSource("file")} />
            Upload a file
          </label>
        </div>
      </fieldset>
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-[#657068]">Resource title</span>
        <input name="title" required maxLength={255} placeholder="Lecture 6 notes" className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
      </label>
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-[#657068]">Course</span>
        <select name="course" required disabled={!courses.length} className="h-12 w-full rounded-xl border border-[#dde3d9] bg-white px-4 outline-none focus:border-[#1f5140] disabled:opacity-50">
          {courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
        </select>
      </label>
      {source === "link" ? (
        <label className="block">
          <span className="mb-2 block text-sm font-bold text-[#657068]">Link URL</span>
          <input name="externalUrl" required type="url" maxLength={2048} placeholder="https://example.com/resource" className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
        </label>
      ) : (
        <div>
          <label className="block">
            <span className="mb-2 block text-sm font-bold text-[#657068]">Choose a file</span>
            <input
              name="file"
              type="file"
              accept=".pdf,.docx,.pptx,.txt"
              required
              onChange={(event) => setFile(event.currentTarget.files?.[0] ?? null)}
              className="w-full rounded-xl border border-[#dde3d9] bg-white px-3 py-3 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#eaf1ec] file:px-3 file:py-2 file:text-sm file:font-semibold file:text-[#1f5140]"
            />
          </label>
          <p className="mt-1.5 text-xs text-[#89958e]">PDF, DOCX, PPTX, or TXT · Up to 25 MB</p>
        </div>
      )}
      <label className="block">
        <span className="mb-2 block text-sm font-bold text-[#657068]">Tags</span>
        <input name="tags" placeholder="Lecture, Exam" className="h-12 w-full rounded-xl border border-[#dde3d9] px-4 outline-none focus:border-[#1f5140]" />
        <span className="mt-1.5 block text-xs text-[#89958e]">Separate tags with commas.</span>
      </label>
      {formError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{formError}</p>}
      <button type="submit" disabled={!courses.length || isSubmitting} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1f5140] text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
        <Upload size={17} /> {isSubmitting ? "Saving..." : source === "file" ? "Upload resource" : "Add resource"}
      </button>
    </form>
  );
}
