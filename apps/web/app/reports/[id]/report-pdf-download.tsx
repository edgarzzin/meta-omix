"use client";

import { DownloadIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { ReportRead } from "@/lib/api-types";

export function ReportPdfDownload({ report }: { report: ReportRead }) {
  const [busy, setBusy] = useState(false);

  const onClick = async () => {
    setBusy(true);
    try {
      const [{ pdf, Document, Page, Text, View, StyleSheet, Font }] = await Promise.all([
        import("@react-pdf/renderer"),
      ]);

      const styles = StyleSheet.create({
        page: { padding: 56, fontFamily: "Helvetica", fontSize: 11, lineHeight: 1.5 },
        title: { fontSize: 22, fontWeight: 700, marginBottom: 8 },
        meta: { fontSize: 9, color: "#666", marginBottom: 16 },
        h2: { fontSize: 16, fontWeight: 700, marginTop: 16, marginBottom: 6 },
        h3: { fontSize: 13, fontWeight: 700, marginTop: 12, marginBottom: 4 },
        para: { marginBottom: 6 },
        footer: { position: "absolute", bottom: 24, left: 56, right: 56, fontSize: 8, color: "#888", textAlign: "center" },
      });

      const blocks = report.body_markdown.split(/\n\n+/);
      const ReportDoc = (
        <Document>
          <Page size="A4" style={styles.page}>
            <Text style={styles.title}>{report.title}</Text>
            <Text style={styles.meta}>
              Generated {new Date(report.provenance.generated_at).toLocaleString()} ·
              {" "}
              {report.provenance.provider} · {report.provenance.model}
            </Text>
            {blocks.map((block, idx) => {
              const trimmed = block.trim();
              if (!trimmed) return null;
              if (trimmed.startsWith("## ")) {
                return (
                  <Text key={idx} style={styles.h2}>
                    {trimmed.slice(3)}
                  </Text>
                );
              }
              if (trimmed.startsWith("### ")) {
                return (
                  <Text key={idx} style={styles.h3}>
                    {trimmed.slice(4)}
                  </Text>
                );
              }
              return (
                <Text key={idx} style={styles.para}>
                  {trimmed}
                </Text>
              );
            })}
            <Text
              style={styles.footer}
              render={({ pageNumber, totalPages }) =>
                `METAOMIX · provenance ${report.provenance.prompt_hash?.slice(0, 8) ?? "—"} · page ${pageNumber} / ${totalPages}`
              }
              fixed
            />
          </Page>
        </Document>
      );

      const blob = await pdf(ReportDoc).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${report.title.replace(/[^\w\-]+/g, "_")}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      iconLeft={<DownloadIcon className="size-3.5" />}
      onClick={onClick}
      disabled={busy}
    >
      {busy ? "Building PDF…" : "Export PDF"}
    </Button>
  );
}
