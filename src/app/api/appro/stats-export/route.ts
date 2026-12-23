import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { SESSION_COOKIE, validateSessionToken } from "@/lib/auth/session";
import { can } from "@/lib/authz/permissions";
import { listStatSuppliers } from "@/services/supply.service";

export const dynamic = "force-dynamic";

// Protège aussi contre l'exécution de formules à l'ouverture dans un tableur.
function csvCell(value: string | number): string {
  const text = String(value).replace(/^([=+\-@])/, "'$1");
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// Export CSV des quantités vendues d'un fournisseur sur un trimestre.
export async function GET(request: Request) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const user = token ? await validateSessionToken(token) : null;
  if (!user) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }
  if (!can(user, "supply:read")) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const url = new URL(request.url);
  const quarter = url.searchParams.get("trimestre") ?? "";
  if (!/^\d{4}-T[1-4]$/.test(quarter)) {
    return NextResponse.json({ error: "Trimestre invalide." }, { status: 400 });
  }
  const suppliers = await listStatSuppliers(user, quarter);
  const supplier = suppliers.find((s) => s.id === url.searchParams.get("fournisseur"));
  if (!supplier) {
    return NextResponse.json({ error: "Fournisseur introuvable." }, { status: 404 });
  }

  const lines = supplier.rows.map((row) =>
    [quarter, row.code, row.name, row.quantity].map(csvCell).join(";")
  );
  const csv = `\uFEFF${["Trimestre;Code;Produit;Quantité vendue", ...lines].join("\r\n")}\r\n`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="statistiques-${quarter}.csv"`,
    },
  });
}
