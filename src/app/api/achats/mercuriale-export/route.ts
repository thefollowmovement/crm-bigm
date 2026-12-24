import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { SESSION_COOKIE, validateSessionToken } from "@/lib/auth/session";
import { can } from "@/lib/authz/permissions";
import { todayParis } from "@/lib/dates";
import { db } from "@/lib/db/client";
import { buildMercurialeWorkbook } from "@/lib/export/mercuriale";
import { getVersion, snapshotMercuriale } from "@/services/mercuriale.service";

export const dynamic = "force-dynamic";

// Export Excel de la mercuriale courante, ou d'une version (`?version=<id>`).
export async function GET(request: Request) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const user = token ? await validateSessionToken(token) : null;
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }
  if (!can(user, "foodcost:read")) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const id = new URL(request.url).searchParams.get("version");
  let lines;
  let name = `mercuriale-${todayParis()}`;
  if (id) {
    const version = /^[0-9a-f-]{36}$/i.test(id) ? await getVersion(user, id) : null;
    if (!version) {
      return NextResponse.json({ error: "Version introuvable." }, { status: 404 });
    }
    lines = version.snapshot;
    name = `mercuriale-version-${version.number}`;
  } else {
    lines = await snapshotMercuriale(user);
  }
  const central = await db.query.depots.findFirst({
    where: (d, { eq }) => eq(d.isCentral, true),
  });

  return new NextResponse(
    new Uint8Array(buildMercurialeWorkbook(lines, central?.id ?? null)),
    {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${name}.xlsx"`,
      },
    }
  );
}
