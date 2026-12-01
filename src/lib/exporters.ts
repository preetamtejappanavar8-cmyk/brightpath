import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export function exportTableToExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, string | number | boolean | undefined>[]
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportTableToPDF(params: {
  title: string;
  subtitle: string;
  headers: string[];
  rows: (string | number)[][];
  filename: string;
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFontSize(16);
  doc.setTextColor(30, 64, 175);
  doc.text('BrightPath — School Dropout Tracking & Follow-up System', 40, 40);

  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(params.title, 40, 62);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${params.subtitle} · Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`,
    40,
    78
  );

  autoTable(doc, {
    startY: 96,
    head: [params.headers],
    body: params.rows,
    styles: {
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [30, 64, 175],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 40, right: 40 },
  });

  doc.save(params.filename.endsWith('.pdf') ? params.filename : `${params.filename}.pdf`);
}
