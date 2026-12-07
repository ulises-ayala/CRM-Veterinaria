import { File, FileAudio, FileSpreadsheet, FileText, FileVideo, ImageIcon } from "lucide-react";
import { extensionOf } from "@/lib/file-type";

export function FileIcon({ kind, fileName, className }: { kind: string; fileName: string; className?: string }) {
  if (kind === "IMAGE") return <ImageIcon className={className} aria-hidden strokeWidth={1.75} />;
  if (kind === "VIDEO") return <FileVideo className={className} aria-hidden strokeWidth={1.75} />;
  if (kind === "AUDIO") return <FileAudio className={className} aria-hidden strokeWidth={1.75} />;
  const ext = extensionOf(fileName);
  if (["xls", "xlsx", "ods", "csv"].includes(ext)) return <FileSpreadsheet className={className} aria-hidden strokeWidth={1.75} />;
  if (["pdf", "doc", "docx", "odt", "txt"].includes(ext)) return <FileText className={className} aria-hidden strokeWidth={1.75} />;
  return <File className={className} aria-hidden strokeWidth={1.75} />;
}
