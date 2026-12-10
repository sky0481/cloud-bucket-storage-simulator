import {
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  Folder,
  Presentation,
} from 'lucide-react';

interface FileTypeIconProps {
  isFolder?: boolean;
  extension?: string;
  className?: string;
}

export function FileTypeIcon({
  isFolder = false,
  extension = '',
  className = 'w-4 h-4',
}: FileTypeIconProps) {
  if (isFolder) {
    return (
      <Folder
        className={`${className} text-amber-600 fill-amber-100 shrink-0`}
        aria-hidden="true"
      />
    );
  }

  const ext = extension.toLowerCase();
  if (ext === '.pdf') {
    return (
      <FileText
        className={`${className} text-red-600 shrink-0`}
        aria-hidden="true"
      />
    );
  }
  if (ext === '.doc' || ext === '.docx') {
    return (
      <FileText
        className={`${className} text-blue-600 shrink-0`}
        aria-hidden="true"
      />
    );
  }
  if (ext === '.xls' || ext === '.xlsx' || ext === '.csv') {
    return (
      <FileSpreadsheet
        className={`${className} text-emerald-700 shrink-0`}
        aria-hidden="true"
      />
    );
  }
  if (ext === '.ppt' || ext === '.pptx') {
    return (
      <Presentation
        className={`${className} text-orange-600 shrink-0`}
        aria-hidden="true"
      />
    );
  }
  if (ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp') {
    return (
      <FileImage
        className={`${className} text-teal-700 shrink-0`}
        aria-hidden="true"
      />
    );
  }

  return (
    <File
      className={`${className} text-slate-500 shrink-0`}
      aria-hidden="true"
    />
  );
}
