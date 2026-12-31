/**
 * /api/admin/[...path] —— 后台 API 的统一入口（单函数）
 *
 * 原 7 个独立 admin 路由合并为这一个 catch-all 入口。
 * 对外路径保持不变：
 *   POST /api/admin/login
 *   POST /api/admin/logout
 *   GET|POST /api/admin/posts      PUT|DELETE /api/admin/posts/[slug]
 *   POST /api/admin/translate
 *   POST /api/admin/upload
 *   GET|POST|DELETE /api/admin/watchlist
 *   GET|POST|DELETE /api/admin/projects
 *   GET|POST|DELETE /api/admin/resources
 *   GET /api/admin/inquiries            POST /api/admin/inquiries/sync
 */

import { NextResponse } from "next/server";
import * as H from "@/lib/adminHandlers";
import * as C from "@/lib/commerceHandlers";

type Ctx = { params: { path: string[] } };

const NOT_FOUND = () =>
  NextResponse.json({ ok: false, message: "Not found" }, { status: 404 });

export async function GET(req: Request, { params }: Ctx) {
  const [a, b] = params.path ?? [];
  if (a === "posts" && !b) return H.postsGET();
  if (a === "watchlist" && !b) return H.watchlistGET();
  if (a === "links" && !b) return H.linksGET();
  if (a === "journal" && !b) return H.journalGET();
  if (a === "calls" && !b) return H.callsGET();
  if (a === "projects" && !b) return C.projectsGET();
  if (a === "resources" && !b) return C.resourcesGET();
  if (a === "inquiries" && !b) return C.inquiriesGET();
  if (a === "radar" && b === "logs") return H.radarLogsGET();
  if (a === "radar" && b === "review") return H.radarReviewGET();
  if (a === "radar" && b === "narratives") return H.radarNarrativesGET();
  if (a === "radar" && b === "tokens") return H.radarTokensGET(req);
  if (a === "radar" && b === "feedback") return H.radarFeedbackGET();
  if (a === "radar" && b === "candidates") return H.radarCandidatesGET();
  if (a === "radar" && b === "social") return H.radarSocialGET();
  return NOT_FOUND();
}

export async function POST(req: Request, { params }: Ctx) {
  const [a, b] = params.path ?? [];
  switch (a) {
    case "login":
      return H.loginPOST(req);
    case "logout":
      return H.logoutPOST(req);
    case "translate":
      return H.translatePOST(req);
    case "upload":
      return H.uploadPOST(req);
    case "watchlist":
      if (b === "events") return H.watchlistEventPOST(req);
      if (b === "tags") return H.tagsPOST(req);
      return H.watchlistPOST(req);
    case "journal":
      return H.journalPOST(req);
    case "calls":
      if (b === "update") return H.callsUpdatePOST(req);
      if (b === "close") return H.callsClosePOST(req);
      if (b === "extremes") return H.callsExtremesPOST(req);
      if (b === "disclosure") return H.callsDisclosurePOST(req);
      if (b === "stance") return H.callsStancePOST(req);
      if (b === "review") return H.callsReviewPOST(req);
      if (b === "translate") return H.callsTranslatePOST(req);
      return H.callsPOST(req);
    case "ai-report":
      return H.aiReportPOST(req);
    case "links":
      return H.linksPOST(req);
    case "radar":
      if (b === "review") return H.radarReviewPOST(req);
      if (b === "narratives") return H.radarNarrativesPOST(req);
      if (b === "content") return H.radarContentPOST(req);
      if (b === "tokens") return H.radarTokensPOST(req);
      if (b === "feedback") return H.radarFeedbackPOST(req);
      if (b === "candidates") return H.radarCandidatesPOST(req);
      if (b === "social") return H.radarSocialPOST(req);
      return NOT_FOUND();
    case "posts":
      return b ? H.postPUT(b, req) : H.postsPOST(req);
    case "projects":
      return C.projectsPOST(req);
    case "resources":
      return C.resourcesPOST(req);
    case "inquiries":
      if (b === "sync") return C.inquiriesSyncPOST();
      return NOT_FOUND();
    default:
      return NOT_FOUND();
  }
}

export async function PUT(req: Request, { params }: Ctx) {
  const [a, b] = params.path ?? [];
  if (a === "posts" && b) return H.postPUT(b, req);
  return NOT_FOUND();
}

export async function DELETE(req: Request, { params }: Ctx) {
  const [a, b] = params.path ?? [];
  if (a === "posts" && b) return H.postDELETE(b);
  if (a === "watchlist" && !b) return H.watchlistDELETE(req);
  if (a === "journal" && !b) return H.journalDELETE(req);
  if (a === "links" && !b) return H.linksDELETE(req);
  if (a === "calls" && !b) return H.callsDELETE(req);
  if (a === "projects" && !b) return C.projectsDELETE(req);
  if (a === "resources" && !b) return C.resourcesDELETE(req);
  return NOT_FOUND();
}
