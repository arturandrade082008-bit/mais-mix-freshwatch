export interface Coluna<T> {
  titulo: string;
  valor: (linha: T) => string | number;
}

export async function exportarExcel<T>(arquivo: string, aba: string, colunas: Coluna<T>[], linhas: T[]) {
  const XLSX = await import("xlsx");
  const dados = [colunas.map((c) => c.titulo), ...linhas.map((l) => colunas.map((c) => c.valor(l)))];
  const ws = XLSX.utils.aoa_to_sheet(dados);
  ws["!cols"] = colunas.map((c, i) => ({
    wch: Math.min(50, Math.max(c.titulo.length, ...dados.slice(1).map((r) => String(r[i] ?? "").length)) + 2),
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, aba.slice(0, 31));
  XLSX.writeFile(wb, `${arquivo}.xlsx`);
}

export async function exportarPDF<T>(arquivo: string, titulo: string, subtitulo: string, colunas: Coluna<T>[], linhas: T[]) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: colunas.length > 6 ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const largura = doc.internal.pageSize.getWidth();
  doc.setFillColor(26, 71, 154);
  doc.rect(0, 0, largura, 18, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text("SUPERMERCADO MAIS MIX – CONTROLE DE VALIDADES", 10, 11.5);
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(14);
  doc.text(titulo, 10, 28);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(subtitulo, 10, 34);
  autoTable(doc, {
    startY: 38,
    head: [colunas.map((c) => c.titulo)],
    body: linhas.map((l) => colunas.map((c) => String(c.valor(l) ?? ""))),
    styles: { fontSize: 8, cellPadding: 1.8 },
    headStyles: { fillColor: [26, 71, 154], textColor: 255 },
    alternateRowStyles: { fillColor: [242, 245, 251] },
    margin: { left: 10, right: 10 },
    didDrawPage: () => {
      const h = doc.internal.pageSize.getHeight();
      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(`Página ${doc.getNumberOfPages()}`, largura - 25, h - 6);
    },
  });
  doc.save(`${arquivo}.pdf`);
}

export function agoraTexto() {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date());
}
