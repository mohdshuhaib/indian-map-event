import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatTimeTaken } from "@/lib/time";
import type { Question, QuizResponse, Session, Team, TeamAttempt } from "@/types/quiz";

export interface TeamResultRow {
  team: Team;
  attempt: TeamAttempt | null;
  attemptedCount: number;
  correctCount: number;
  skippedCount: number;
  totalQuestions: number;
  responses: QuizResponse[];
}

export function exportSessionResultsPdf(
  session: Session,
  rows: TeamResultRow[],
  questionsBySet: Record<1 | 2, Question[]>
) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // Sort by total_score descending
  const sorted = [...rows].sort(
    (a, b) => (b.attempt?.total_score ?? 0) - (a.attempt?.total_score ?? 0)
  );

  // 1. Header Banner
  doc.setFillColor(49, 46, 129); // Indigo-900
  doc.rect(0, 0, pageWidth, 30, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("INTERACTIVE INDIA MAP QUIZ", margin, 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(224, 231, 255);
  doc.text(
    `Official Result Sheet  •  ${session.name}  •  Generated ${new Date().toLocaleString()}`,
    margin,
    22
  );

  // 2. Podium Highlights (Top 3)
  let currentY = 38;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("PODIUM HIGHLIGHTS", margin, currentY);
  currentY += 4;

  const podiumColors: [number, number, number][] = [
    [254, 243, 199], // Gold tint
    [241, 245, 249], // Silver tint
    [255, 237, 213], // Bronze tint
  ];
  const podiumBorder: [number, number, number][] = [
    [217, 119, 6],
    [100, 116, 139],
    [194, 65, 12],
  ];

  const cardWidth = (pageWidth - margin * 2 - 8) / 3;
  sorted.slice(0, 3).forEach((item, idx) => {
    const x = margin + idx * (cardWidth + 4);
    const bg = podiumColors[idx];
    const border = podiumBorder[idx];
    doc.setFillColor(bg[0], bg[1], bg[2]);
    doc.setDrawColor(border[0], border[1], border[2]);
    doc.roundedRect(x, currentY, cardWidth, 20, 2.5, 2.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(border[0], border[1], border[2]);
    doc.text(`#${idx + 1} PLACE`, x + 4, currentY + 6);

    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(item.team.name, x + 4, currentY + 12.5);

    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`${item.attempt?.total_score ?? 0} Marks`, x + 4, currentY + 17.5);
  });

  currentY += 27;

  // 3. Team Standings Table
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("TEAM STANDINGS", margin, currentY);

  autoTable(doc, {
    startY: currentY + 3,
    margin: { left: margin, right: margin },
    head: [["Rank", "Team Name", "Set", "Attempted", "Correct", "Skipped", "Score", "Time Taken", "Status"]],
    body: sorted.map((row, idx) => [
      `#${idx + 1}`,
      row.team.name,
      `Set ${row.team.assigned_set}`,
      `${row.attemptedCount}/${row.totalQuestions}`,
      `${row.correctCount}`,
      `${row.skippedCount}`,
      `${row.attempt?.total_score ?? 0}`,
      formatTimeTaken(row.attempt?.started_at, row.attempt?.completed_at),
      row.attempt?.status === "completed"
        ? "Completed"
        : row.attempt?.status === "in_progress"
          ? "In Progress"
          : "Not Started",
    ]),
    styles: {
      fontSize: 9,
      cellPadding: 2.5,
      halign: "center",
      textColor: [30, 41, 59],
    },
    columnStyles: {
      1: { halign: "left", fontStyle: "bold" },
      6: { fontStyle: "bold", textColor: [21, 128, 61] },
    },
    headStyles: {
      fillColor: [79, 70, 229],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  // 4. Question-by-Question Breakdown (compact)
  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("QUESTION-BY-QUESTION BREAKDOWN", margin, finalY + 8);

  const breakdownRows: (string | number)[][] = [];
  for (const row of sorted) {
    const qs = questionsBySet[row.team.assigned_set] ?? [];
    const respMap = new Map(row.responses.map((r) => [r.question_id, r]));
    qs.forEach((q) => {
      const r = respMap.get(q.id);
      const outcome = !r
        ? "Unanswered"
        : r.is_skipped
          ? "Skipped"
          : r.is_correct
            ? "Correct"
            : "Incorrect";
      breakdownRows.push([
        row.team.name,
        `Set ${q.set_number}`,
        q.title,
        q.question_type.toUpperCase(),
        outcome,
        r ? `${r.awarded_marks}/${q.marks}` : `0/${q.marks}`,
      ]);
    });
  }

  autoTable(doc, {
    startY: finalY + 11,
    margin: { left: margin, right: margin, bottom: 12 },
    head: [["Team", "Set", "Place / Question", "Mode", "Result", "Marks"]],
    body: breakdownRows,
    styles: {
      fontSize: 7.2,
      cellPadding: 1.4,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [51, 65, 85],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  const safeName = session.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  doc.save(`india-map-quiz-${safeName}-results.pdf`);
}
