
export enum FileType {
  PDF = 'PDF',
  WORD = 'Word',
  EXCEL = 'Excel',
  ALL = 'الكل'
}

export interface FileEntry {
  id: string;
  name: string;
  type: FileType;
  extension: string;
  path: string;
  size: number;
  lastModified: number;
  handle?: FileSystemFileHandle; // Optional because it doesn't survive JSON serialization
}

export interface ScanProgress {
  scannedCount: number;
  isScanning: boolean;
  error?: string;
}
