export interface AudioFile {
  id: string;
  file: File;
  name: string;
  duration: number;
  size: number;
}

export type OutputFormat = 'mp3' | 'wav' | 'flac';

export type MergeStatus = 'idle' | 'merging' | 'complete' | 'error';
