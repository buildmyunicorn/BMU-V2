import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';

export interface SowDeliverableExportRow {
  title: string;
  phaseLabel: string;
  note?: string;
  estimateLabel: string;
}

export interface SowRentedExportRow {
  title: string;
  note?: string;
  monthlyLabel?: string;
}

export interface SowExportPayload {
  fileSlug: string;
  title: string;
  dateStr: string;
  supplierCategoryLabel: string;
  businessName: string;
  contactLine: string;
  productFormat: string;
  targetCustomer: string;
  overviewNarrative: string;
  primaryChannel: string;
  timelineLabel: string;
  budgetLabel: string;
  buildRows: SowDeliverableExportRow[];
  buyRows: SowDeliverableExportRow[];
  rentRows: SowRentedExportRow[];
  outOfScopeV2: string[];
  additionalInstructions?: string;
  grantComplianceLabel: string;
}

/**
 * Normalizes text for jsPDF built-in Helvetica (WinAnsiEncoding)
 * so symbols outside WinAnsi never render as garbled glyphs.
 */
function sanitizePdfText(input: string): string {
  if (!input) return '';
  return input
    .replace(/✓|✔/g, '[x]')
    .replace(/→/g, '->')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[^\x09\x0A\x0D\x20-\xFF\u20AC\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, '');
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Generates and downloads a crisp A4 PDF Statement of Work (.pdf).
 */
export async function downloadStatementOfWorkPdf(
  payload: SowExportPayload
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 46;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 54;
  let y = 48;

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      y = 48;
    }
  };

  // Top Emerald Eyebrow
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(4, 120, 87); // emerald-700
  doc.text(
    sanitizePdfText(
      `STATEMENT OF WORK  ·  ${payload.supplierCategoryLabel.toUpperCase()}`
    ),
    marginX,
    y
  );
  y += 18;

  // Document Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(15, 23, 42); // slate-900
  const titleLines = doc.splitTextToSize(
    sanitizePdfText(payload.title),
    contentWidth
  ) as string[];
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 22;

  // Date & Business sub-line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text(
    sanitizePdfText(
      `Prepared by ${payload.businessName}  ·  Date: ${payload.dateStr}`
    ),
    marginX,
    y
  );
  y += 12;

  // Emerald Accent Divider
  doc.setDrawColor(4, 120, 87);
  doc.setLineWidth(1.5);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 16;

  // Reply-To / Send Quotes Banner
  const replyText = sanitizePdfText(`Send quotes to: ${payload.contactLine}`);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  const replyLines = doc.splitTextToSize(replyText, contentWidth - 24) as string[];
  const replyBoxH = replyLines.length * 13 + 14;
  doc.setFillColor(236, 253, 245); // emerald-50
  doc.setDrawColor(167, 243, 208); // emerald-200
  doc.setLineWidth(0.75);
  doc.roundedRect(marginX, y, contentWidth, replyBoxH, 6, 6, 'FD');
  doc.setTextColor(6, 95, 70); // emerald-800
  doc.text(replyLines, marginX + 12, y + 16);
  y += replyBoxH + 14;

  // 2x2 Summary Metadata Grid
  const metaItems: Array<[string, string]> = [
    ['Product Format', payload.productFormat],
    ['Primary Channel', payload.primaryChannel],
    ['Target Timeline', payload.timelineLabel],
    ['Target Budget (ex-VAT)', payload.budgetLabel],
  ];
  const colW = (contentWidth - 10) / 2;
  for (let i = 0; i < metaItems.length; i += 2) {
    ensureSpace(44);
    [0, 1].forEach((offset) => {
      const item = metaItems[i + offset];
      if (!item) return;
      const boxX = marginX + offset * (colW + 10);
      doc.setFillColor(248, 250, 252); // slate-50
      doc.setDrawColor(226, 232, 240); // slate-200
      doc.setLineWidth(0.6);
      doc.roundedRect(boxX, y, colW, 38, 5, 5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(sanitizePdfText(item[0].toUpperCase()), boxX + 10, y + 14);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      const valLine = (
        doc.splitTextToSize(sanitizePdfText(item[1]), colW - 20) as string[]
      )[0] || '';
      doc.text(valLine, boxX + 10, y + 29);
    });
    y += 45;
  }

  // Project Overview Narrative
  if (payload.overviewNarrative.trim()) {
    y += 6;
    const overviewLines = doc.splitTextToSize(
      sanitizePdfText(payload.overviewNarrative.trim()),
      contentWidth
    ) as string[];
    ensureSpace(overviewLines.length * 14 + 28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(4, 120, 87);
    doc.text('PROJECT OVERVIEW', marginX, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    doc.text(overviewLines, marginX, y);
    y += overviewLines.length * 14 + 8;

    if (payload.targetCustomer.trim()) {
      const custLines = doc.splitTextToSize(
        sanitizePdfText(`Target customer: ${payload.targetCustomer.trim()}`),
        contentWidth
      ) as string[];
      ensureSpace(custLines.length * 13 + 8);
      doc.setFontSize(9.5);
      doc.setTextColor(71, 85, 105);
      doc.text(custLines, marginX, y);
      y += custLines.length * 13 + 6;
    }
  }

  const drawDeliverableSection = (
    heading: string,
    rows: SowDeliverableExportRow[],
    emptyLabel: string
  ) => {
    y += 10;
    ensureSpace(44);
    doc.setFillColor(241, 245, 249);
    doc.rect(marginX, y, contentWidth, 22, 'F');
    doc.setFillColor(4, 120, 87);
    doc.rect(marginX, y, 3, 22, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(heading.toUpperCase()), marginX + 10, y + 14.5);
    y += 30;

    if (rows.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9.5);
      doc.setTextColor(148, 163, 184);
      doc.text(sanitizePdfText(emptyLabel), marginX + 4, y + 4);
      y += 16;
      return;
    }

    rows.forEach((row, idx) => {
      const titleStr = sanitizePdfText(
        `${idx + 1}. ${row.title} (${row.phaseLabel})`
      );
      const titleLines = doc.splitTextToSize(
        titleStr,
        contentWidth - 125
      ) as string[];
      const noteLines = row.note?.trim()
        ? (doc.splitTextToSize(
            sanitizePdfText(row.note.trim()),
            contentWidth - 125
          ) as string[])
        : [];
      const rowH =
        titleLines.length * 13 +
        (noteLines.length > 0 ? noteLines.length * 12 + 2 : 0) +
        14;

      ensureSpace(rowH + 4);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.5);
      doc.roundedRect(marginX, y, contentWidth, rowH, 4, 4, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(titleLines, marginX + 10, y + 15);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(4, 120, 87);
      doc.text(
        sanitizePdfText(row.estimateLabel),
        pageWidth - marginX - 10,
        y + 15,
        { align: 'right' }
      );

      if (noteLines.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text(
          noteLines,
          marginX + 10,
          y + 15 + titleLines.length * 13
        );
      }

      y += rowH + 6;
    });
  };

  drawDeliverableSection(
    `1. Custom Build Deliverables (${payload.buildRows.length})`,
    payload.buildRows,
    'No custom build deliverables selected.'
  );

  drawDeliverableSection(
    `2. Equipment, Licences & One-Off Purchases (${payload.buyRows.length})`,
    payload.buyRows,
    'No one-off equipment or purchase items selected.'
  );

  // 3. Rented / Off-the-Shelf Stack
  y += 10;
  ensureSpace(46);
  doc.setFillColor(241, 245, 249);
  doc.rect(marginX, y, contentWidth, 22, 'F');
  doc.setFillColor(4, 120, 87);
  doc.rect(marginX, y, 3, 22, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(
    '3. EXISTING RENTED / OFF-THE-SHELF STACK (INTEGRATE ONLY - DO NOT REBUILD)',
    marginX + 10,
    y + 14.5
  );
  y += 32;

  if (payload.rentRows.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(148, 163, 184);
    doc.text('No rented off-the-shelf tools listed.', marginX + 4, y);
    y += 14;
  } else {
    payload.rentRows.forEach((r) => {
      const line = sanitizePdfText(
        `• ${r.title}${r.monthlyLabel ? ` (${r.monthlyLabel})` : ''}${
          r.note ? ` — ${r.note}` : ''
        }`
      );
      const wrapped = doc.splitTextToSize(line, contentWidth - 8) as string[];
      ensureSpace(wrapped.length * 13 + 4);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      doc.text(wrapped, marginX + 6, y);
      y += wrapped.length * 13 + 3;
    });
  }

  // 4. Out of Scope for V1
  if (payload.outOfScopeV2.length > 0) {
    y += 10;
    const outText = sanitizePdfText(payload.outOfScopeV2.join('  ·  '));
    const outLines = doc.splitTextToSize(outText, contentWidth - 24) as string[];
    const boxH = outLines.length * 13 + 30;
    ensureSpace(boxH + 8);
    doc.setFillColor(255, 251, 235); // amber-50
    doc.setDrawColor(253, 230, 138); // amber-200
    doc.roundedRect(marginX, y, contentWidth, boxH, 5, 5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(146, 64, 14); // amber-800
    doc.text('4. EXPLICITLY OUT OF SCOPE FOR VERSION 1', marginX + 12, y + 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(120, 53, 15);
    doc.text(outLines, marginX + 12, y + 30);
    y += boxH + 8;
  }

  // Additional Supplier Instructions
  if (payload.additionalInstructions?.trim()) {
    y += 10;
    const noteLines = doc.splitTextToSize(
      sanitizePdfText(payload.additionalInstructions.trim()),
      contentWidth
    ) as string[];
    ensureSpace(noteLines.length * 13 + 32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('ADDITIONAL SUPPLIER INSTRUCTIONS', marginX, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(noteLines, marginX, y);
    y += noteLines.length * 13 + 6;
  }

  // Quotation Requirements Footer Box
  y += 12;
  const reqBullets = [
    `Reply to: ${payload.contactLine}`,
    `Formal itemized net ex-VAT quotation on company letterhead (${payload.grantComplianceLabel} compliant) showing company registration and VAT number.`,
    'Pricing broken down by deliverable / line item, estimated delivery lead time, milestone payment schedule, warranty/support terms, and full IP assignment upon final payment.',
  ];
  const reqLines = reqBullets.flatMap(
    (b) => doc.splitTextToSize(sanitizePdfText(`• ${b}`), contentWidth - 24) as string[]
  );
  const reqBoxH = reqLines.length * 12.5 + 32;
  ensureSpace(reqBoxH + 10);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, y, contentWidth, reqBoxH, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(4, 120, 87);
  doc.text('QUOTATION & COMPLIANCE REQUIREMENTS', marginX + 12, y + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(reqLines, marginX + 12, y + 31);

  // Page numbers across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      sanitizePdfText(`${payload.businessName} · Statement of Work`),
      marginX,
      pageHeight - 24
    );
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 24,
      { align: 'right' }
    );
  }

  const pdfBlob = doc.output('blob');
  triggerBlobDownload(pdfBlob, `${payload.fileSlug}-statement-of-work.pdf`);
}

/**
 * Generates and downloads an editable Microsoft Word (.docx) Statement of Work
 * that opens cleanly in Microsoft Word, Google Docs, and Apple Pages.
 */
export async function downloadStatementOfWorkDocx(
  payload: SowExportPayload
): Promise<void> {
  const thinBorder = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: 'E2E8F0',
  };

  const makeMetaCell = (label: string, value: string) =>
    new TableCell({
      width: { size: 50, type: WidthType.PERCENTAGE },
      shading: { type: ShadingType.CLEAR, fill: 'F8FAFC' },
      borders: {
        top: thinBorder,
        bottom: thinBorder,
        left: thinBorder,
        right: thinBorder,
      },
      margins: { top: 120, bottom: 120, left: 160, right: 160 },
      children: [
        new Paragraph({
          spacing: { after: 40 },
          children: [
            new TextRun({
              text: label.toUpperCase(),
              bold: true,
              size: 16,
              color: '64748B',
              font: 'Calibri',
            }),
          ],
        }),
        new Paragraph({
          children: [
            new TextRun({
              text: value || '—',
              bold: true,
              size: 21,
              color: '0F172A',
              font: 'Calibri',
            }),
          ],
        }),
      ],
    });

  const buildDeliverablesTable = (rows: SowDeliverableExportRow[]) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            new TableCell({
              width: { size: 58, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
              borders: {
                top: thinBorder,
                bottom: thinBorder,
                left: thinBorder,
                right: thinBorder,
              },
              margins: { top: 100, bottom: 100, left: 140, right: 140 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: 'Deliverable & Scope Notes',
                      bold: true,
                      size: 18,
                      color: '334155',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 17, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
              borders: {
                top: thinBorder,
                bottom: thinBorder,
                left: thinBorder,
                right: thinBorder,
              },
              margins: { top: 100, bottom: 100, left: 140, right: 140 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: 'Rollout Phase',
                      bold: true,
                      size: 18,
                      color: '334155',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 25, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
              borders: {
                top: thinBorder,
                bottom: thinBorder,
                left: thinBorder,
                right: thinBorder,
              },
              margins: { top: 100, bottom: 100, left: 140, right: 140 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: 'Target Est. / Quote (ex-VAT)',
                      bold: true,
                      size: 18,
                      color: '334155',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        ...rows.map(
          (r, idx) =>
            new TableRow({
              children: [
                new TableCell({
                  borders: {
                    top: thinBorder,
                    bottom: thinBorder,
                    left: thinBorder,
                    right: thinBorder,
                  },
                  margins: { top: 110, bottom: 110, left: 140, right: 140 },
                  children: [
                    new Paragraph({
                      spacing: { after: r.note ? 40 : 0 },
                      children: [
                        new TextRun({
                          text: `${idx + 1}. ${r.title}`,
                          bold: true,
                          size: 20,
                          color: '0F172A',
                          font: 'Calibri',
                        }),
                      ],
                    }),
                    ...(r.note
                      ? [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: r.note,
                                size: 18,
                                color: '64748B',
                                font: 'Calibri',
                              }),
                            ],
                          }),
                        ]
                      : []),
                  ],
                }),
                new TableCell({
                  borders: {
                    top: thinBorder,
                    bottom: thinBorder,
                    left: thinBorder,
                    right: thinBorder,
                  },
                  margins: { top: 110, bottom: 110, left: 140, right: 140 },
                  children: [
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: r.phaseLabel,
                          size: 19,
                          color: '065F46',
                          font: 'Calibri',
                        }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  borders: {
                    top: thinBorder,
                    bottom: thinBorder,
                    left: thinBorder,
                    right: thinBorder,
                  },
                  margins: { top: 110, bottom: 110, left: 140, right: 140 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      children: [
                        new TextRun({
                          text: r.estimateLabel,
                          bold: true,
                          size: 19,
                          color: '0F172A',
                          font: 'Calibri',
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            })
        ),
      ],
    });

  const makeSectionHeading = (title: string) =>
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 320, after: 140 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 6, color: 'A7F3D0' },
      },
      children: [
        new TextRun({
          text: title,
          bold: true,
          size: 24,
          color: '065F46',
          font: 'Calibri',
        }),
      ],
    });

  const children: Array<Paragraph | Table> = [
    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: `STATEMENT OF WORK  ·  ${payload.supplierCategoryLabel.toUpperCase()}`,
          bold: true,
          size: 18,
          color: '047857',
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: payload.title,
          bold: true,
          size: 38,
          color: '0F172A',
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 180 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12, color: '047857' },
      },
      children: [
        new TextRun({
          text: `Prepared by ${payload.businessName}  ·  Date: ${payload.dateStr}`,
          size: 20,
          color: '475569',
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 120, after: 200 },
      shading: { type: ShadingType.CLEAR, fill: 'ECFDF5' },
      children: [
        new TextRun({
          text: 'Send quotes to: ',
          bold: true,
          size: 20,
          color: '065F46',
          font: 'Calibri',
        }),
        new TextRun({
          text: payload.contactLine,
          size: 20,
          color: '0F172A',
          font: 'Calibri',
        }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeMetaCell('Product Format', payload.productFormat),
            makeMetaCell('Primary Sales Channel', payload.primaryChannel),
          ],
        }),
        new TableRow({
          children: [
            makeMetaCell('Target Delivery Timeline', payload.timelineLabel),
            makeMetaCell('Target Budget (ex-VAT)', payload.budgetLabel),
          ],
        }),
      ],
    }),
  ];

  if (payload.overviewNarrative.trim() || payload.targetCustomer.trim()) {
    children.push(makeSectionHeading('Project Overview'));
    if (payload.overviewNarrative.trim()) {
      children.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: payload.overviewNarrative.trim(),
              size: 21,
              color: '1E293B',
              font: 'Calibri',
            }),
          ],
        })
      );
    }
    if (payload.targetCustomer.trim()) {
      children.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: 'Target customer: ',
              bold: true,
              size: 20,
              color: '334155',
              font: 'Calibri',
            }),
            new TextRun({
              text: payload.targetCustomer.trim(),
              size: 20,
              color: '334155',
              font: 'Calibri',
            }),
          ],
        })
      );
    }
  }

  // 1. Custom Build Deliverables
  children.push(
    makeSectionHeading(
      `1. Custom Build Deliverables (${payload.buildRows.length})`
    )
  );
  if (payload.buildRows.length === 0) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: 'No custom build deliverables selected.',
            italics: true,
            size: 20,
            color: '64748B',
            font: 'Calibri',
          }),
        ],
      })
    );
  } else {
    children.push(buildDeliverablesTable(payload.buildRows));
  }

  // 2. Equipment & One-Off Purchases
  children.push(
    makeSectionHeading(
      `2. Equipment, Licences & One-Off Purchases (${payload.buyRows.length})`
    )
  );
  if (payload.buyRows.length === 0) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: 'No one-off equipment or purchase items selected.',
            italics: true,
            size: 20,
            color: '64748B',
            font: 'Calibri',
          }),
        ],
      })
    );
  } else {
    children.push(buildDeliverablesTable(payload.buyRows));
  }

  // 3. Rented / Off-the-Shelf Stack
  children.push(
    makeSectionHeading(
      '3. Existing Rented / Off-the-Shelf Stack (Integrate Only — Do Not Custom-Build)'
    )
  );
  if (payload.rentRows.length === 0) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: 'No rented off-the-shelf tools listed.',
            italics: true,
            size: 20,
            color: '64748B',
            font: 'Calibri',
          }),
        ],
      })
    );
  } else {
    payload.rentRows.forEach((r) => {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: r.title,
              bold: true,
              size: 20,
              color: '0F172A',
              font: 'Calibri',
            }),
            ...(r.monthlyLabel
              ? [
                  new TextRun({
                    text: ` (${r.monthlyLabel})`,
                    size: 19,
                    color: '047857',
                    font: 'Calibri',
                  }),
                ]
              : []),
            ...(r.note
              ? [
                  new TextRun({
                    text: ` — ${r.note}`,
                    size: 19,
                    color: '475569',
                    font: 'Calibri',
                  }),
                ]
              : []),
          ],
        })
      );
    });
  }

  // 4. Out of Scope for V1
  if (payload.outOfScopeV2.length > 0) {
    children.push(
      makeSectionHeading('4. Explicitly Out of Scope for Version 1')
    );
    payload.outOfScopeV2.forEach((item) => {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 50 },
          children: [
            new TextRun({
              text: item,
              size: 20,
              color: '78350F',
              font: 'Calibri',
            }),
          ],
        })
      );
    });
  }

  // Additional Supplier Instructions
  if (payload.additionalInstructions?.trim()) {
    children.push(makeSectionHeading('Additional Supplier Instructions'));
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: payload.additionalInstructions.trim(),
            size: 20,
            color: '1E293B',
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  // Quotation Requirements
  children.push(makeSectionHeading('Quotation & Delivery Requirements'));
  [
    `Send formal quotation to: ${payload.contactLine}`,
    `Itemized net ex-VAT quotation on company letterhead (${payload.grantComplianceLabel} compliant) showing company registration and VAT number.`,
    'Pricing broken down per deliverable / line item above, estimated delivery timeline, milestone payment schedule, warranty/support terms, and full IP assignment upon final payment.',
  ].forEach((req) => {
    children.push(
      new Paragraph({
        bullet: { level: 0 },
        spacing: { after: 70 },
        children: [
          new TextRun({
            text: req,
            size: 19,
            color: '334155',
            font: 'Calibri',
          }),
        ],
      })
    );
  });

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `${payload.fileSlug}-statement-of-work.docx`);
}
