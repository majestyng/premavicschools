// Builds a ready-made PDF of one term's result, in the browser.
//
// Loaded only when a student presses "Download PDF" (dynamic import), so the
// PDF library never slows down any page that doesn't need it.
//
// The totals, grades and remarks are worked out with the same functions the
// on-screen sheet uses, so the PDF can never disagree with what was shown.

import { scoreTotal, gradeFor, caOf, isScored, MAX_SCORES } from "@/lib/academic";
import {
  AFFECTIVE_TRAITS,
  PSYCHOMOTOR_SKILLS,
  hasAssessment,
  isSignatureImage,
} from "@/lib/assessment";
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
 *
 * The sheet must fit on one page. It is drawn at full size first; if the
 * content spills onto a second page the same sheet is redrawn slightly
 * smaller, until it fits. Typical results never need a second pass.
 *
 * @param {{ session, term, name, email, result, signature, passport }} data
 */
export async function downloadResultPdf({ session, term, name, email, result, signature, passport }) {
  const [{ jsPDF }, { default: autoTable }, crest] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    loadCrest(),
  ]);

  let doc = null;
  for (const scale of [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64]) {
    doc = renderResult({
      jsPDF,
      autoTable,
      crest,
      scale,
      session,
      term,
      name,
      email,
      result,
      signature,
      passport,
    });
    if (doc.getNumberOfPages() === 1) break;
  }

  doc.save(fileName(name, term, session));
}

/** Draw the whole sheet once. Returns the document, without saving it. */
function renderResult({
  jsPDF,
  autoTable,
  crest,
  scale,
  session,
  term,
  name,
  email,
  result,
  signature,
  passport,
}) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });

  // Shrinking the fonts shrinks every text block and every table row, which
  // is what makes the retry above converge on one page.
  if (scale !== 1) {
    const setFontSize = doc.setFontSize.bind(doc);
    doc.setFontSize = (size) => setFontSize(size * scale);
  }
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 16;
  let y = margin;

  // --- Letterhead -----------------------------------------------------------
  const logoH = 22;
  const logoW = logoH * (419 / 410); // crest.png is 419 x 410
  if (crest) doc.addImage(crest, "PNG", margin, y, logoW, logoH, "crest", "FAST");

  const textX = crest ? margin + logoW + 6 : margin;
  const textW = pageW - margin - textX;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...CREST_BLUE);
  doc.text(site.name, textX, y + 8);

  doc.setFont("helvetica", "italic");
  doc.setFontSize(10);
  doc.setTextColor(...ORANGE_DEEP);
  doc.text(site.motto, textX, y + 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  // Wrap the campus addresses to the space beside the crest, then advance
  // past whichever is lower: the crest or the address block. Fixed offsets
  // here made the header overlap when an address ran onto a second line.
  const campuses = site.campuses.flatMap((c) =>
    doc.splitTextToSize(`${c.state}: ${c.lines.join(", ")}`, textW)
  );
  doc.text(campuses, textX, y + 19);

  y = Math.max(y + logoH, y + 19 + campuses.length * 3.4) + 3;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(
    `${site.email}  ·  ${site.phones.slice(0, 2).join("  ·  ")}  ·  ${site.url.replace(/^https?:\/\//, "")}`,
    margin,
    y
  );

  y += 3;
  doc.setDrawColor(...CREST_BLUE);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageW - margin, y);

  // --- Title ----------------------------------------------------------------
  y += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.setTextColor(...INK);
  doc.text("Student Result Sheet", pageW / 2, y, { align: "center" });
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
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

  y += 5;
  // Rows need clear air between them: with a 20mm box the first row's value
  // sat on the second row's labels, and the labels touched the box top.
  const boxH = 25;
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
  const valueW = col - 10;
  details.forEach(([label, value], i) => {
    const cx = margin + 5 + (i % 2) * col;
    const cy = y + 7.5 + Math.floor(i / 2) * 10;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), cx, cy - 3);
    doc.setTextColor(...INK);
    // Step the value's font down until it fits its half of the box, so a long
    // name or campus can never reach into the neighbouring column.
    const text = String(value);
    let size = 10.5;
    doc.setFontSize(size);
    while (size > 7 && doc.getTextWidth(text) > valueW) {
      size -= 0.5;
      doc.setFontSize(size);
    }
    doc.text(doc.splitTextToSize(text, valueW)[0], cx, cy + 2);
  });
  y += boxH + 5;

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
  const tablePad = (subjects.length > 15 ? 0.8 : dense ? 1.0 : 1.2) * scale;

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
    styles: { font: "helvetica", fontSize: tableFont * scale, textColor: INK, lineColor: LINE, lineWidth: 0.2, cellPadding: tablePad },
    headStyles: { fillColor: CREST_BLUE, textColor: [255, 255, 255], fontStyle: "bold", halign: "center", fontSize: tableFont * scale },
    footStyles: { fillColor: PAPER, textColor: INK, fontStyle: "bold", fontSize: tableFont * scale },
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

  // The date shown at the foot of the sheet: when this result was uploaded or
  // last updated, never a hand-entered date.
  const at = result?.updatedAt || result?.uploadedAt;
  const resultDate = at ? new Date(at).toLocaleDateString("en-GB") : "";
  const dateLabel =
    result?.uploadedAt && result?.updatedAt && result.updatedAt !== result.uploadedAt
      ? "Result updated"
      : "Result uploaded";

  // --- Affective traits & psychomotor skills (Nursery 1 to Year 6) ----------
  if (result?.assessment && hasAssessment(result.class)) {
    y = drawAssessment(doc, autoTable, {
      assessment: result.assessment,
      scale,
      y,
      margin,
      pageW,
      ensureSpace,
      color: { INK, MUTED, LINE },
    });
  }

  // --- Grade key ------------------------------------------------------------
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  const keyLines = doc.splitTextToSize(
    "Grade key:  A 70–100 Excellent  ·  B 60–69 Very good  ·  C 50–59 Good  ·  D 45–49 Fair  ·  E 40–44 Pass  ·  F 0–39 Needs improvement",
    pageW - margin * 2
  );
  ensureSpace(keyLines.length * 3.5 + 3);
  doc.text(keyLines, margin, y);
  y += keyLines.length * 3.5;

  // --- Comments, at the foot just above the footer --------------------------
  drawComments(doc, {
    y,
    margin,
    pageW,
    pageH,
    comment: result?.comment || "",
    headComment: result?.assessment?.headTeacherComment || result?.headRemark || "",
    classSign: result?.assessment?.classTeacherSign || "",
    headSign: signature || result?.assessment?.headTeacherSign || "",
    dateLabel,
    resultDate,
    scale,
    color: { INK, MUTED },
  });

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

  return doc;
}

/**
 * The affective traits / psychomotor skills ratings: a compact 4-column
 * table. Comments and signatures are drawn at the foot of the page by
 * drawComments(). Returns the y position after it.
 */
function drawAssessment(doc, autoTable, { assessment: a, scale = 1, y, margin, pageW, ensureSpace, color }) {
  const { INK, MUTED } = color;
  const line = (v) => (v ? String(v) : "-");

  ensureSpace(24);
  y += 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...INK);
  doc.text("Affective Traits & Psychomotor Skills", margin, y);
  y += 3.4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...MUTED);
  doc.text("Keys to rating:  1 Very Poor  ·  2 Poor  ·  3 Fair  ·  4 Good  ·  5 Excellent", margin, y);

  const rows = [];
  for (let i = 0; i < Math.max(AFFECTIVE_TRAITS.length, PSYCHOMOTOR_SKILLS.length); i++) {
    const t = AFFECTIVE_TRAITS[i];
    const s = PSYCHOMOTOR_SKILLS[i];
    rows.push([
      t?.label || "",
      t ? line(a.affective?.[t.id]) : "",
      s?.label || "",
      s ? line(a.psychomotor?.[s.id]) : "",
    ]);
  }

  autoTable(doc, {
    startY: y + 2,
    margin: { left: margin, right: margin, bottom: 24 },
    body: rows,
    theme: "grid",
    styles: { font: "helvetica", fontSize: 6.5 * scale, textColor: INK, lineColor: [220, 223, 240], lineWidth: 0.1, cellPadding: 0.45 * scale },
    columnStyles: {
      0: { cellWidth: 70 },
      1: { cellWidth: 19, halign: "center", fontStyle: "bold" },
      2: { cellWidth: 70 },
      3: { cellWidth: 19, halign: "center", fontStyle: "bold" },
    },
  });

  return doc.lastAutoTable.finalY + 3;
}

/**
 * The class teacher's and Head Teacher's comments, drawn at the foot of the
 * page just above the footer, with their sign-offs and the result date.
 * Returns nothing: it is the last thing on the sheet.
 */
function drawComments(
  doc,
  { y, margin, pageW, pageH, comment, headComment, classSign, headSign, dateLabel, resultDate, scale = 1, color }
) {
  const { INK, MUTED } = color;
  const W = pageW - margin * 2;
  const lineH = 3.5 * Math.max(scale, 0.85);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const commentLines = comment ? doc.splitTextToSize(comment, W) : [];
  const headLines = headComment ? doc.splitTextToSize(headComment, W) : [];
  const blockH =
    (commentLines.length ? 4 + commentLines.length * lineH : 0) +
    (headLines.length ? 4 + headLines.length * lineH : 0) +
    12;

  // If it cannot sit above the footer, start a new page: the one-page retry
  // then shrinks the sheet until everything fits again.
  if (y + 4 + blockH > pageH - 17) {
    doc.addPage();
    y = 16;
  }
  // Otherwise anchor it to the foot of the page, just above the footer.
  y = Math.max(y + 4, pageH - 17 - blockH);

  const drawComment = (label, lines) => {
    if (!lines.length) return;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text(label, margin, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text(lines, margin, y);
    y += lines.length * lineH;
  };

  drawComment("Class Teacher's Comments", commentLines);
  drawComment("Head Teacher's Comments", headLines);

  const signs = [["Class Teacher's Sign.", classSign]];
  if (headLines.length) signs.push(["Head Teacher's Sign.", headSign]);
  signs.push([dateLabel, resultDate]);
  const colW = W / signs.length;
  signs.forEach(([label, value], i) => {
    const x = margin + i * colW;
    if (isSignatureImage(value)) {
      doc.addImage(
        value,
        String(value).startsWith("data:image/png") ? "PNG" : "JPEG",
        x,
        y + 1,
        34,
        7,
        `comment-sign-${i}`,
        "FAST"
      );
    } else if (value) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(...INK);
      doc.text(String(value), x, y + 8);
    }
    doc.setDrawColor(...MUTED);
    doc.setLineWidth(0.2);
    doc.line(x, y + 9, x + colW - 10, y + 9);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(label, x, y + 12);
  });
}
