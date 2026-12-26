// Cool Care — Client-side A4 Vector PDF Generator (uses jsPDF 2.5.1)
// Note: Built-in Helvetica in jsPDF does not include the Unicode rupee glyph (₹),
// so the PDF uses "Rs." while the HTML UI displays "₹".
import { BUSINESS_INFO } from "./config.js";
import { fmtMoney, fmtSlashDate } from "./utils.js";
import { SIGNATURE_DATA_URI } from "./signature.js";

function drawPhoneIcon(doc, x, y) {
  doc.setDrawColor(51, 65, 85);
  doc.setLineWidth(0.35);
  doc.roundedRect(x, y, 2.4, 3.8, 0.4, 0.4, "S");
  doc.line(x + 0.9, y + 3.2, x + 1.5, y + 3.2);
}

function drawTableHeader(doc, y, layout) {
  const { marginX, rightX, colNoX, colDescX, colQtyCenter, colPriceRight, colTotalRight, dark, slate } = layout;
  doc.setLineDashPattern([], 0);
  doc.setDrawColor(...slate);
  doc.setLineWidth(0.5);
  doc.line(marginX, y, rightX, y);

  const labelY = y + 6.5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...dark);
  doc.text("NO.", colNoX, labelY);
  doc.text("DESCRIPTION", colDescX, labelY);
  doc.text("QTY", colQtyCenter, labelY, { align: "center" });
  doc.text("PRICE", colPriceRight, labelY, { align: "right" });
  doc.text("TOTAL", colTotalRight, labelY, { align: "right" });

  const bottomY = labelY + 3;
  doc.line(marginX, bottomY, rightX, bottomY);
  return bottomY;
}

export function buildAndSaveBillPDF({ toText, billNo, billDateISO, acHeader, validItems, grandTotal }) {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    throw new Error("PDF library failed to load. Check internet connection.");
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  const pageW = 210;
  const pageH = 297;
  const marginX = 18;
  const contentW = pageW - marginX * 2; // 174mm
  const rightX = marginX + contentW;    // 192mm

  const layout = {
    marginX,
    rightX,
    colNoX: marginX,
    colDescX: marginX + 14,
    colDescW: 86,
    colQtyCenter: 128,
    colPriceRight: 162,
    colTotalRight: rightX,
    navy: [36, 52, 102],
    dark: [17, 24, 39],
    slate: [71, 85, 105],
    dotColor: [148, 163, 184],
  };

  // --- HEADER ---
  doc.setTextColor(...layout.navy);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(30);
  doc.text(BUSINESS_INFO.name, marginX, 27);

  doc.setTextColor(...layout.dark);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(BUSINESS_INFO.address, marginX, 34);

  // Right header: SERVICE BILL + phone numbers
  doc.setTextColor(...layout.navy);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("SERVICE", 148, 22, { align: "center" });
  doc.text("BILL", 148, 27, { align: "center" });

  doc.setTextColor(...layout.dark);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  drawPhoneIcon(doc, 162, 18.6);
  doc.text(BUSINESS_INFO.phones[0], 166.5, 21.8);
  drawPhoneIcon(doc, 162, 24.1);
  doc.text(BUSINESS_INFO.phones[1], 166.5, 27.3);

  // --- TO / NO / DATE ---
  let y = 52;
  doc.setTextColor(...layout.dark);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text("To", marginX, y);

  doc.text("No.", 142, y);
  doc.setLineDashPattern([0.6, 1.0], 0);
  doc.setDrawColor(...layout.dotColor);
  doc.setLineWidth(0.35);
  doc.line(151, y + 1.2, rightX, y + 1.2);
  doc.setFont("helvetica", "bold");
  doc.text(billNo, 152, y);

  doc.setFont("helvetica", "normal");
  doc.text("Date", 142, y + 10);
  doc.line(153, y + 11.2, rightX, y + 11.2);
  doc.text(fmtSlashDate(billDateISO), 154, y + 10);

  const toLines = doc.splitTextToSize(toText, 96);
  const minToLines = Math.max(1, toLines.length);
  let toY = y + 9;
  for (let i = 0; i < minToLines; i++) {
    if (toLines[i]) {
      doc.setFont("helvetica", "bold");
      doc.text(toLines[i], marginX, toY);
    }
    doc.setLineDashPattern([0.6, 1.0], 0);
    doc.setDrawColor(...layout.dotColor);
    doc.line(marginX, toY + 1.5, 118, toY + 1.5);
    toY += 7.5;
  }

  // --- TABLE HEADER ---
  y = Math.max(toY + 12, y + 26);
  y = drawTableHeader(doc, y, layout);

  // --- TABLE ROWS (AC header first, then sequential numbered work items) ---
  const rowHeight = 10;
  const pdfRows = [];
  if (acHeader) {
    pdfRows.push({ isAcHeader: true, text: acHeader });
  }
  validItems.forEach((item, idx) => {
    pdfRows.push({
      isAcHeader: false,
      no: idx + 1,
      description: item.description.trim(),
      qty: item.qty,
      price: item.price,
    });
  });

  const minRows = 8;
  const totalRows = Math.max(minRows, pdfRows.length);

  for (let i = 0; i < totalRows; i++) {
    const entry = pdfRows[i];
    const descText = entry ? (entry.isAcHeader ? entry.text : entry.description) : "";
    doc.setFontSize(10.5);
    const descLines = entry ? doc.splitTextToSize(descText, layout.colDescW) : [""];
    const blockH = Math.max(rowHeight, descLines.length * 5.2 + 4.5);

    // Multi-page break: close table, add page, and repeat column headers
    if (y + blockH > pageH - 55) {
      doc.setLineDashPattern([], 0);
      doc.setDrawColor(...layout.slate);
      doc.setLineWidth(0.5);
      doc.line(marginX, y, rightX, y);
      doc.addPage();
      y = drawTableHeader(doc, 20, layout);
    }

    const textY = y + 6.5;
    doc.setFontSize(10.5);
    if (entry && entry.isAcHeader) {
      doc.setTextColor(...layout.dark);
      doc.setFont("helvetica", "bold");
      doc.text(descLines, layout.colDescX, textY);
    } else if (entry) {
      const qtyVal = parseFloat(entry.qty) || 0;
      const priceVal = parseFloat(entry.price) || 0;
      const lineTotal = qtyVal * priceVal;

      doc.setTextColor(...layout.dark);
      doc.setFont("helvetica", "normal");
      doc.text(String(entry.no), layout.colNoX + 1, textY);
      doc.text(descLines, layout.colDescX, textY);
      doc.text(String(qtyVal), layout.colQtyCenter, textY, { align: "center" });
      doc.text(entry.price !== "" ? fmtMoney(priceVal) : "", layout.colPriceRight, textY, { align: "right" });
      doc.text(entry.price !== "" ? fmtMoney(lineTotal) : "", layout.colTotalRight, textY, { align: "right" });
    }

    y += blockH;

    if (i < totalRows - 1) {
      doc.setLineDashPattern([0.6, 1.0], 0);
      doc.setDrawColor(...layout.dotColor);
      doc.setLineWidth(0.35);
      doc.line(marginX, y, rightX, y);
    }
  }

  // Bottom solid rule of table
  doc.setLineDashPattern([], 0);
  doc.setDrawColor(...layout.slate);
  doc.setLineWidth(0.5);
  doc.line(marginX, y, rightX, y);

  // --- GRAND TOTAL ---
  y += 10;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...layout.dark);
  doc.text("Total", 150, y, { align: "right" });
  doc.text(`Rs. ${fmtMoney(grandTotal)}`, rightX, y, { align: "right" });

  doc.setLineWidth(0.45);
  doc.line(156, y + 2.2, rightX, y + 2.2);

  // --- SIGNATORY FOOTER (exact preserved signature image & dimensions) ---
  if (y + 62 > pageH) {
    doc.addPage();
    y = 24;
  }
  const sigY = Math.max(y + 32, 246);
  const sigCenter = rightX - 22;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.text("For ", sigCenter - 10, sigY);
  doc.setFont("helvetica", "bold");
  doc.text(BUSINESS_INFO.name, sigCenter - 3, sigY);

  const sigImgW = 22;
  const sigImgH = 10.08;
  doc.addImage(SIGNATURE_DATA_URI, "PNG", sigCenter - sigImgW / 2, sigY + 7.2, sigImgW, sigImgH);

  doc.setDrawColor(...layout.slate);
  doc.setLineWidth(0.4);
  doc.line(rightX - 44, sigY + 18, rightX, sigY + 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Authorised Signatory", sigCenter, sigY + 23, { align: "center" });

  const safeBillNo = billNo.replace(/[\\/:*?"<>|]/g, "-").trim() || "bill";
  doc.save(`Cool Care bill no ${safeBillNo}.pdf`);
}
