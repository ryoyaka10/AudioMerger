import dynamic from 'next/dynamic';

const AudioMerger = dynamic(() => import('@/components/AudioMerger'), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen bg-bg flex items-center justify-center">
      <div className="text-content-dim text-sm">読み込み中...</div>
    </div>
  ),
});

export default function Home() {
  return (
    <main className="min-h-screen bg-bg">
      <AudioMerger />
    </main>
  );
}
