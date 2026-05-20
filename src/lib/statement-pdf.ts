import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";

export interface StatementRecord {
  created_at: string;
  service: string;
  staff: string;
  customer_type: string;
  style: string | null;
  price: number;
  commission: number;
  paid: boolean;
  payment_method: string | null;
}

export interface StatementOptions {
  shopName: string;
  from: Date;
  to: Date;
  records: StatementRecord[];
}

export function generateStatementPdf({ shopName, from, to, records }: StatementOptions) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(shopName, 40, 50);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Shop Statement", 40, 68);
  doc.text(
    `Period: ${format(from, "dd MMM yyyy")} — ${format(to, "dd MMM yyyy")}`,
    40,
    82,
  );
  doc.text(`Generated: ${format(new Date(), "dd MMM yyyy, HH:mm")}`, 40, 96);

  // Summary
  const totalRevenue = records.reduce((s, r) => s + (r.price || 0), 0);
  const totalCommission = records.reduce((s, r) => s + (r.commission || 0), 0);
  const totalPaid = records.filter((r) => r.paid).reduce((s, r) => s + r.price, 0);
  const totalPending = totalRevenue - totalPaid;
  const net = totalRevenue - totalCommission;

  const sx = pageWidth - 240;
  doc.setFont("helvetica", "bold");
  doc.text("Summary", sx, 50);
  doc.setFont("helvetica", "normal");
  const rows: [string, string][] = [
    ["Transactions", String(records.length)],
    ["Revenue", "NGN " + totalRevenue.toLocaleString()],
    ["Commissions", "NGN " + totalCommission.toLocaleString()],
    ["Net (shop)", "NGN " + net.toLocaleString()],
    ["Paid", "NGN " + totalPaid.toLocaleString()],
    ["Pending", "NGN " + totalPending.toLocaleString()],
  ];
  rows.forEach(([k, v], i) => {
    doc.text(k, sx, 68 + i * 14);
    doc.text(v, pageWidth - 40, 68 + i * 14, { align: "right" });
  });

  // Divider
  doc.setDrawColor(200);
  doc.line(40, 160, pageWidth - 40, 160);

  // Table
  autoTable(doc, {
    startY: 175,
    head: [["Date", "Service", "Staff", "Type", "Style", "Price", "Comm.", "Status"]],
    body: records.map((r) => [
      format(new Date(r.created_at), "dd/MM/yy"),
      r.service,
      r.staff,
      r.customer_type,
      r.style || "-",
      r.price.toLocaleString(),
      r.commission.toLocaleString(),
      r.paid ? r.payment_method || "paid" : "pending",
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    columnStyles: {
      5: { halign: "right" },
      6: { halign: "right" },
    },
    margin: { left: 40, right: 40 },
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(
      `${shopName} • Statement • Page ${i} of ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 20,
      { align: "center" },
    );
  }

  const filename = `statement-${format(from, "yyyyMMdd")}-${format(to, "yyyyMMdd")}.pdf`;
  doc.save(filename);
}
