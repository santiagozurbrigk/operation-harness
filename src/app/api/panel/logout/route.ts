import { cookies } from "next/headers";
import { PANEL_COOKIE } from "@/lib/auth";

export async function POST(req: Request) {
  (await cookies()).delete(PANEL_COOKIE);
  return Response.redirect(new URL("/login", req.url), 303);
}
