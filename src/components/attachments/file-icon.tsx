import { File, FileAudio, FileSpreadsheet, FileText, FileVideo, ImageIcon } from "lucide-react";
import { extensionOf } from "@/lib/file-type";

export function FileIcon({ kind, fileName, className }: { kind: string; fileName: string; className?: string }) {
  if (kind === "IMAGE") return <ImageIcon className={className} aria-hidden />;
  if (kind === "VIDEO") return <FileVideo className={className} aria-hidden />;
  if (kind === "AUDIO") return <FileAudio className={className} aria-hidden />;
  const ext = extensionOf(fileName);
  if (["xls", "xlsx", "ods", "csv"].includes(ext)) return <FileSpreadsheet className={className} aria-hidden />;
  if (["pdf", "doc", "docx", "odt", "txt"].includes(ext)) return <FileText className={className} aria-hidden />;
  return <File className={className} aria-hidden />;
}
