import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifySessionToken, COOKIE_NAME } from "@/lib/auth";
import { ProjectSchema, ResourceSchema, deleteProject, deleteResource, getProjects, getResources, saveProject, saveResource } from "@/lib/commerce";
import { readInquiries, syncPendingInquiries, isCrmConfigured } from "@/lib/inquiry-store";

function authorized(): boolean {
  return verifySessionToken(cookies().get(COOKIE_NAME)?.value);
}

function unauthorized() {
  return NextResponse.json({ ok: false, message: "未登录" }, { status: 401 });
}

export async function projectsGET() {
  if (!authorized()) return unauthorized();
  return NextResponse.json({ ok: true, projects: await getProjects({ includeUnpublished: true }) });
}

export async function projectsPOST(req: Request) {
  if (!authorized()) return unauthorized();
  const parsed = ProjectSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, message: parsed.error.issues[0]?.message ?? "项目字段不完整" }, { status: 400 });
  await saveProject(parsed.data);
  return NextResponse.json({ ok: true });
}

export async function projectsDELETE(req: Request) {
  if (!authorized()) return unauthorized();
  const body = await req.json() as { slug?: string };
  if (!body.slug) return NextResponse.json({ ok: false, message: "缺少项目标识" }, { status: 400 });
  await deleteProject(body.slug);
  return NextResponse.json({ ok: true });
}

export async function resourcesGET() {
  if (!authorized()) return unauthorized();
  return NextResponse.json({ ok: true, resources: await getResources({ includeUnpublished: true }) });
}

export async function resourcesPOST(req: Request) {
  if (!authorized()) return unauthorized();
  const parsed = ResourceSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, message: parsed.error.issues[0]?.message ?? "资源字段不完整" }, { status: 400 });
  await saveResource(parsed.data);
  return NextResponse.json({ ok: true });
}

export async function resourcesDELETE(req: Request) {
  if (!authorized()) return unauthorized();
  const body = await req.json() as { id?: string };
  if (!body.id) return NextResponse.json({ ok: false, message: "缺少资源标识" }, { status: 400 });
  await deleteResource(body.id);
  return NextResponse.json({ ok: true });
}

export async function inquiriesGET() {
  if (!authorized()) return unauthorized();
  const inquiries = await readInquiries();
  return NextResponse.json({ ok: true, inquiries, crmConfigured: isCrmConfigured() });
}

export async function inquiriesSyncPOST() {
  if (!authorized()) return unauthorized();
  const result = await syncPendingInquiries();
  return NextResponse.json({ ok: true, ...result });
}
