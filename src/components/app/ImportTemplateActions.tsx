import { useEffect, useState } from "react";
import { Copy, Download, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { deliverFile } from "@/lib/deliver-file";
import { parseDelimited } from "@/lib/spreadsheet";
import template from "../../../public/downloads/modele-import-portefeuille.csv?raw";

const filename = "modele-import-portefeuille";

export function ImportTemplateActions() {
  const [excel, setExcel] = useState<Blob | null>(null);
  const [excelFailed, setExcelFailed] = useState(false);

  useEffect(() => {
    let active = true;
    import("xlsx").then((xlsx) => {
      const sheet = xlsx.utils.aoa_to_sheet(parseDelimited(template));
      sheet["!cols"] = [20, 32, 44, 20, 22, 26, 20].map((wch) => ({ wch }));
      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, sheet, "Portefeuille");
      const bytes: ArrayBuffer = xlsx.write(workbook, { type: "array", bookType: "xlsx" });
      if (active) setExcel(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    }).catch(() => { if (active) setExcelFailed(true); });
    return () => { active = false; };
  }, []);

  const download = (blob: Blob, extension: string) => {
    void deliverFile(blob, `${filename}.${extension}`).catch(() => {
      toast.error("Téléchargement indisponible. Essayez « Copier le modèle ».");
    });
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-2 min-[420px]:w-auto min-[420px]:flex-row min-[420px]:flex-wrap">
      <Button variant="outline" className="h-auto min-h-9 w-full whitespace-normal min-[420px]:w-auto" onClick={() => download(new Blob(["\uFEFF", template.replace(/^\uFEFF/, "")], { type: "text/csv;charset=utf-8" }), "csv")}>
        <Download /> Télécharger le modèle
      </Button>
      <Button variant="outline" className="h-auto min-h-9 w-full whitespace-normal min-[420px]:w-auto" disabled={!excel} title={excelFailed ? "Excel indisponible ; le modèle CSV reste disponible" : "Télécharger le modèle Excel"} onClick={() => { if (excel) download(excel, "xlsx"); }}>
        <FileSpreadsheet /> Excel
      </Button>
      <Button variant="outline" className="h-auto min-h-9 w-full whitespace-normal min-[420px]:w-auto" onClick={() => {
        if (!navigator.clipboard?.writeText) {
          toast.error("Copie indisponible dans ce navigateur. Utilisez le modèle CSV ou Excel.");
          return;
        }
        void navigator.clipboard.writeText(template.replace(/^\uFEFF/, "")).then(() => toast.success("Modèle copié.")).catch(() => toast.error("Copie refusée par le navigateur. Utilisez le modèle CSV ou Excel."));
      }}>
        <Copy /> Copier le modèle
      </Button>
    </div>
  );
}