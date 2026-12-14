// Builds a ready-made PDF of one term's result, in the browser.
//
// Loaded only when a student presses "Download PDF" (dynamic import), so the
// PDF library never slows down any page that doesn't need it.
//
// The totals, grades and remarks are worked out with the same functions the
// on-screen sheet uses, so the PDF can never disagree with what was shown.

import { scoreTotal, gradeFor, caOf, isScored, MAX_SCORES } from "@/lib/academic";
import { site } from "@/lib/site";

// Crest colours, matching the website's design tokens.
const CREST_BLUE = [63, 63, 149];
const INK = [30, 30, 90];
const ORANGE_DEEP = [201, 74, 6];
const MUTED = [96, 98, 130];
const LINE = [220, 223, 240];
const PAPER = [247, 248, 253];

/** Fetch the crest and hand it back as a data URL jsPDF can embed. */
async function loadCrest() {
  try {
    const res = await fetch("/crest.png");
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null; // no logo is better than no PDF
  }
}

/** A safe file name: "Premavic-Result-Ada-Obi-1st-term-2026-2027.pdf". */
function fileName(name, term, session) {
  const clean = (s) =>
    String(s || "")
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-");
  const who = clean(name) || "Student";
  const sess = clean(String(session || "").replace(/\//g, "-"));
  return `Premavic-Result-${who}-${clean(term)}-term-${sess}.pdf`.replace(/-+/g, "-");
}

/**
 * Create and download the PDF.
 * @param {{ session, term, name, email, result, signature, passport }} data
 */
export async function downloadResultPdf({ session, term, name, email, result, signature, passport }) {
  const [{ jsPDF }, { default: autoTable }, crest] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    loadCrest(),
  ]);

  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 16;
  let y = margin;

  // --- Letterhead -----------------------------------------------------------
  const logoH = 26;
  const logoW = logoH * (419 / 410); // crest.png is 419 x 410
  if (crest) doc.addImage(crest, "PNG", margin, y, logoW, logoH, "crest", "FAST");

  const textX = crest ? margin + logoW + 6 : margin;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...CREST_BLUE);
  doc.text(site.name, textX, y + 9);

  doc.setFont("helvetica", "italic");
  doc.setFontSize(10);
  doc.setTextColor(...ORANGE_DEEP);
  doc.text(site.motto, textX, y + 15);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  const campuses = site.campuses.map((c) => `${c.state}: ${c.lines.join(", ")}`);
  doc.text(campuses, textX, y + 20);

  y += logoH + 4;
  doc.setFontSize(8.5);
  doc.text(`${site.email}  ·  ${site.phones.slice(0, 2).join("  ·  ")}  ·  ${site.url.replace(/^https?:\/\//, "")}`, margin, y);

  y += 3;
  doc.setDrawColor(...CREST_BLUE);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageW - margin, y);

  // --- Title ----------------------------------------------------------------
  y += 10;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...INK);
  doc.text("Student Result Sheet", pageW / 2, y, { align: "center" });
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(...MUTED);
  doc.text(`${term} term  ·  ${session} academic session`, pageW / 2, y, { align: "center" });

  // --- Pupil details --------------------------------------------------------
  const subjects = Object.values(result?.subjects || {}).sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );
  const scored = subjects.filter(isScored);
  const grand = scored.reduce((sum, s) => sum + scoreTotal(s), 0);
  const average = scored.length ? grand / scored.length : 0;
  const campus = site.campuses.find((c) => c.id === result?.campus);

  y += 7;
  const boxH = 24;
  const photoH = boxH;
  const photoW = photoH * 0.8; // passport photographs are 4:5
  const boxW = pageW - margin * 2 - (passport ? photoW + 6 : 0);
  doc.setFillColor(...PAPER);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, boxW, boxH, 2, 2, "FD");
  if (passport) {
    const format = passport.startsWith("data:image/png") ? "PNG" : "JPEG";
    doc.addImage(passport, format, pageW - margin - photoW, y, photoW, photoH, "passport", "FAST");
  }

  const col = boxW / 2;
  const details = [
    ["Name", name || "—"],
    ["Email", email || "—"],
    ["Class", result?.class || "—"],
    ["Campus", campus?.name || result?.campus || "—"],
  ];
  details.forEach(([label, value], i) => {
    const cx = margin + 5 + (i % 2) * col;
    const cy = y + 8 + Math.floor(i / 2) * 10;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), cx, cy - 3);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    doc.text(doc.splitTextToSize(String(value), col - 10)[0], cx, cy + 2);
  });
  y += boxH + 6;

  // --- Scores table ---------------------------------------------------------
  const body = subjects.map((s) => {
    const blank = !isScored(s);
    const total = scoreTotal(s);
    const { grade, remark } = gradeFor(total);
    return [
      s.name,
      caOf(s) ?? "—",
      s.exam ?? "—",
      blank ? "—" : String(total),
      blank ? "—" : grade,
      blank ? "—" : remark,
    ];
  });

  // Long subject lists get slightly tighter rows so the sheet stays on one
  // page instead of spilling into a second.
  const dense = subjects.length > 12;
  const tableFont = subjects.length > 15 ? 7.5 : dense ? 8 : 8.5;
  const tablePad = subjects.length > 15 ? 1.1 : dense ? 1.3 : 1.6;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 20 },
    head: [[
      "Subject",
      `CA (${MAX_SCORES.ca})`,
      `Exam (${MAX_SCORES.exam})`,
      "Total (100)",
      "Grade",
      "Remark",
    ]],
    body: body.length ? body : [["No subjects recorded", "", "", "", "", ""]],
    foot: scored.length
      ? [["Total", "", "", String(grand), `out of ${scored.length * 100}`, ""]]
      : undefined,
    theme: "grid",
    styles: { font: "helvetica", fontSize: tableFont, textColor: INK, lineColor: LINE, lineWidth: 0.2, cellPadding: tablePad },
    headStyles: { fillColor: CREST_BLUE, textColor: [255, 255, 255], fontStyle: "bold", halign: "center", fontSize: tableFont },
    footStyles: { fillColor: PAPER, textColor: INK, fontStyle: "bold", fontSize: tableFont },
    alternateRowStyles: { fillColor: [251, 251, 254] },
    columnStyles: {
      0: { halign: "left", cellWidth: 50 },
      1: { halign: "center" },
      2: { halign: "center" },
      3: { halign: "center", fontStyle: "bold" },
      4: { halign: "center", fontStyle: "bold" },
      5: { halign: "left" },
    },
  });

  y = doc.lastAutoTable.finalY + 6;

  // Keep the bottom band clear for the footer. The layout below is compact so
  // a normal result stays on one page; the page break is only a safety net for
  // exceptionally long remarks.
  const FOOTER_TOP = pageH - 19;
  const ensureSpace = (height) => {
    if (y + height > FOOTER_TOP) {
      doc.addPage();
      y = margin;
    }
  };

  // --- Summary --------------------------------------------------------------
  ensureSpace(8);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...INK);
  doc.text(
    `Subjects: ${scored.length}     Overall total: ${grand} / ${scored.length * 100}     Average: ${scored.length ? average.toFixed(1) : "—"}`,
    margin,
    y
  );
  y += 6;

  // --- Teacher's comment ----------------------------------------------------
  if (result?.comment) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    const lines = doc.splitTextToSize(result.comment, pageW - margin * 2);
    ensureSpace(8 + lines.length * 4.2);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    doc.text("Teacher's comment", margin, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    doc.text(lines, margin, y);
    y += lines.length * 4.2 + 4;
  }

  // --- Head Teacher's remark, with the signature beside it ------------------
  // Putting the signature to the right of the remark saves the height of a
  // separate block and keeps the whole sheet on one page.
  const sigW = 42;
  const sigH = 16;
  const sigX = pageW - margin - sigW;
  const remarkW = pageW - margin * 2 - sigW - 10;
  const remark = result?.headRemark || "";
  const remarkLines = remark ? doc.splitTextToSize(remark, remarkW) : [];
  const remarkHeight = remarkLines.length ? 4 + remarkLines.length * 4.2 : 0;
  const signatureHeight = sigH + 8;

  ensureSpace(Math.max(remarkHeight, signatureHeight) + 4);

  if (remarkLines.length) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text("Head Teacher's remark", margin, y);
    doc.setFont("helvetica", "normal");
    doc.text(remarkLines, margin, y + 4);
  }

  if (signature) {
    const format = signature.startsWith("data:image/jpeg") ? "JPEG" : "PNG";
    doc.addImage(signature, format, sigX, y, sigW, sigH, "head-signature", "FAST");
  }
  doc.setDrawColor(...MUTED);
  doc.setLineWidth(0.3);
  doc.line(sigX, y + sigH, pageW - margin, y + sigH);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text("Head Teacher's signature", sigX + sigW / 2, y + sigH + 3.5, { align: "center" });

  y += Math.max(remarkHeight, signatureHeight) + 5;

  // --- Grade key ------------------------------------------------------------
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  const keyLines = doc.splitTextToSize(
    "Grade key:  A 70–100 Excellent  ·  B 60–69 Very good  ·  C 50–59 Good  ·  D 45–49 Fair  ·  E 40–44 Pass  ·  F 0–39 Needs improvement",
    pageW - margin * 2
  );
  ensureSpace(keyLines.length * 3.8 + 4);
  doc.text(keyLines, margin, y);

  // --- Footer (on every page) -----------------------------------------------
  const generated = new Date().toLocaleString("en-GB", {
    timeZone: "Africa/Lagos",
    dateStyle: "long",
    timeStyle: "short",
  });
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(margin, pageH - 16, pageW - margin, pageH - 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`Generated from the ${site.name} portal on ${generated}.`, margin, pageH - 11);
    doc.text(site.url.replace(/^https?:\/\//, ""), pageW - margin, pageH - 11, { align: "right" });
  }

  doc.setProperties({
    title: `${site.name} result - ${name || "Student"} - ${term} term ${session}`,
    subject: "Student result sheet",
    author: site.name,
    creator: `${site.name} portal`,
  });

  doc.save(fileName(name, term, session));
}
