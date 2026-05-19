import type { AudioFile, OutputFormat } from './types';

type ProgressCallback = (progress: number, message?: string) => void;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let ffmpegInstance: any = null;
let ffmpegLoaded = false;

async function getFFmpeg(onProgress?: ProgressCallback) {
  if (ffmpegInstance && ffmpegLoaded) return ffmpegInstance;

  onProgress?.(5, 'FFmpeg を読み込み中...');

  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const { toBlobURL } = await import('@ffmpeg/util');

  const ffmpeg = new FFmpeg();
  const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';

  onProgress?.(8, 'WASM コアをダウンロード中...');

  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  });

  ffmpegInstance = ffmpeg;
  ffmpegLoaded = true;
  return ffmpeg;
}

const MIME_MAP: Record<OutputFormat, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  flac: 'audio/flac',
};

export async function convertToMp3(
  file: File,
  onProgress?: ProgressCallback
): Promise<File> {
  const ffmpeg = await getFFmpeg(onProgress);
  const { fetchFile } = await import('@ffmpeg/util');

  const ext = file.name.split('.').pop()?.toLowerCase() || 'mp4';
  const unique = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const inputName = `conv_${unique}.${ext}`;
  const outputName = `conv_${unique}.mp3`;

  onProgress?.(5, 'ファイルを読み込み中...');
  await ffmpeg.writeFile(inputName, await fetchFile(file));

  onProgress?.(15, 'MP3 に変換中...');

  const progressHandler = ({ progress }: { progress: number }) => {
    const clamped = Math.max(0, Math.min(1, progress));
    onProgress?.(15 + Math.round(clamped * 80), 'MP3 に変換中...');
  };
  ffmpeg.on('progress', progressHandler);

  try {
    await ffmpeg.exec([
      '-i', inputName,
      '-vn',
      '-c:a', 'libmp3lame',
      '-q:a', '2',
      outputName,
    ]);
  } finally {
    ffmpeg.off('progress', progressHandler);
  }

  onProgress?.(97, '仕上げ中...');
  const data = await ffmpeg.readFile(outputName);
  await Promise.all([
    ffmpeg.deleteFile(inputName).catch(() => {}),
    ffmpeg.deleteFile(outputName).catch(() => {}),
  ]);

  onProgress?.(100, '完了');

  const baseName = file.name.replace(/\.[^.]+$/, '');
  return new File([data], `${baseName}.mp3`, { type: 'audio/mpeg' });
}

export async function mergeAudioFiles(
  files: AudioFile[],
  format: OutputFormat,
  startSeconds?: number,
  endSeconds?: number,
  onProgress?: ProgressCallback
): Promise<Blob> {
  const ffmpeg = await getFFmpeg(onProgress);
  const { fetchFile } = await import('@ffmpeg/util');

  onProgress?.(10, 'ファイルを読み込み中...');

  // Write all input files to FFmpeg virtual FS
  const inputNames: string[] = [];
  for (let i = 0; i < files.length; i++) {
    const ext = files[i].file.name.split('.').pop()?.toLowerCase() || 'mp3';
    const name = `input${i}.${ext}`;
    inputNames.push(name);
    await ffmpeg.writeFile(name, await fetchFile(files[i].file));
    onProgress?.(
      10 + Math.round(((i + 1) / files.length) * 20),
      `ファイル ${i + 1}/${files.length} を読み込み中...`
    );
  }

  onProgress?.(30, '結合中...');

  const outputName = `output.${format}`;

  // Build filter_complex: handles mixed formats/sample rates automatically
  const filterInputs = inputNames.map((_, i) => `[${i}:a]`).join('');
  let filterStr = `${filterInputs}concat=n=${inputNames.length}:v=0:a=1`;

  const hasStart = startSeconds !== undefined && startSeconds > 0;
  const hasEnd = endSeconds !== undefined;

  if (hasStart || hasEnd) {
    const start = startSeconds ?? 0;
    if (hasEnd && endSeconds !== undefined) {
      filterStr += `,atrim=start=${start}:end=${endSeconds}`;
    } else if (hasStart) {
      filterStr += `,atrim=start=${start}`;
    }
    filterStr += ',asetpts=PTS-STARTPTS';
  }

  filterStr += '[out]';

  const inputs: string[] = [];
  for (const name of inputNames) {
    inputs.push('-i', name);
  }

  const cmd: string[] = [...inputs, '-filter_complex', filterStr, '-map', '[out]'];

  switch (format) {
    case 'mp3':
      cmd.push('-c:a', 'libmp3lame', '-q:a', '2');
      break;
    case 'flac':
      cmd.push('-c:a', 'flac');
      break;
    case 'wav':
      cmd.push('-c:a', 'pcm_s16le', '-ar', '44100');
      break;
  }

  cmd.push(outputName);

  const progressHandler = ({ progress }: { progress: number }) => {
    const clamped = Math.max(0, Math.min(1, progress));
    onProgress?.(30 + Math.round(clamped * 65), '音声を処理中...');
  };

  ffmpeg.on('progress', progressHandler);

  try {
    await ffmpeg.exec(cmd);
  } finally {
    ffmpeg.off('progress', progressHandler);
  }

  onProgress?.(97, '仕上げ中...');

  const data = await ffmpeg.readFile(outputName);

  // Cleanup virtual FS
  await Promise.all([
    ...inputNames.map((n: string) => ffmpeg.deleteFile(n).catch(() => {})),
    ffmpeg.deleteFile(outputName).catch(() => {}),
  ]);

  onProgress?.(100, '完了！');

  return new Blob([data], { type: MIME_MAP[format] });
}
