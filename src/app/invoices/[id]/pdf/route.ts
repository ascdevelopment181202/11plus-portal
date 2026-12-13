import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { invoicePdf } from "@/lib/invoice-pdf";
import { getInvoice } from "@/lib/invoices";

/**
 * One invoice as a PDF. The tutor can fetch any; a family only its own child's, once sent:
 * the database rules decide. Add ?download=1 to save it instead of opening it.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await getCurrentUser();
  const invoice = await getInvoice((await params).id);
  if (!invoice) return new NextResponse("This invoice is not available.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  const bytes = await invoicePdf(invoice);
  const fileName = `Invoice ${invoice.number}.pdf`.replace(/[^\w .-]+/g, "");
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${request.nextUrl.searchParams.get("download") === "1" ? "attachment" : "inline"}; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
