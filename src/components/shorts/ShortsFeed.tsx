import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, Play, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import type { ShortVideo } from '@/types';
import { Logo } from '@/components/ui/glass';
import { LiveClock } from '@/components/LiveClock';
import { Button } from '@/components/ui/button';
import { onMediaPauseRequest } from '@/lib/media-focus';

export function ShortsFeed({ items }: { items: ShortVideo[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLElement | null)[]>([]);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const index = Number((visible.target as HTMLElement).dataset['shortIndex']);
      if (Number.isInteger(index)) { setActive(index); setPaused(false); }
    }, { root: container, threshold: [0.65, 0.85] });
    slideRefs.current.forEach(slide => { if (slide) observer.observe(slide); });
    return () => observer.disconnect();
  }, [items.length]);

  useEffect(() => {
    videoRefs.current.forEach((video, index) => { if (video && index !== active) video.pause(); });
    const video = videoRefs.current[active];
    if (!video || paused || failed.includes(items[active]?.id ?? '')) return;
    video.muted = muted;
    if (typeof video.play !== 'function') return;
    try {
      const result = video.play();
      if (result) void result.catch(() => {
        video.muted = true; setMuted(true); setSoundBlocked(true);
        if (typeof video.play === 'function') void video.play()?.catch(() => {});
      });
    } catch { setSoundBlocked(true); }
  }, [active, paused, muted, failed, items]);

  useEffect(() => onMediaPauseRequest(() => {
    videoRefs.current[active]?.pause();
    setPaused(true);
  }), [active]);

  function goTo(index: number) {
    const next = Math.max(0, Math.min(items.length - 1, index));
    const container = containerRef.current;
    setActive(next); setPaused(false);
    if (container) container.scrollTo({ top: container.clientHeight * next, behavior: 'smooth' });
  }

  function togglePlayback() {
    const video = videoRefs.current[active];
    if (!video) return;
    if (video.paused) { setPaused(false); if (typeof video.play === 'function') void video.play()?.catch(() => {}); }
    else { video.pause(); setPaused(true); }
  }

  function enableSound() {
    const video = videoRefs.current[active];
    if (!video) return;
    video.muted = false; setMuted(false); setSoundBlocked(false);
    if (typeof video.play === 'function') void video.play()?.catch(() => setSoundBlocked(true));
  }

  if (!items.length) return <div className="grid min-h-80 place-items-center rounded-2xl border border-glass-border bg-card p-6 text-center"><div><Play className="mx-auto mb-3 size-10 text-neon" /><h2 className="font-bold">लवकरच नवे Shorts</h2><p className="mt-1 text-sm text-muted-foreground">मंजूर झालेले Shorts येथे एका नंतर एक पाहता येतील.</p></div></div>;

  const currentFailed = failed.includes(items[active]?.id ?? '');
  return <div className="relative">
    <div ref={containerRef} tabIndex={0} aria-label="Shorts व्हिडिओ फीड" onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); goTo(active + 1); } if (e.key === 'ArrowUp') { e.preventDefault(); goTo(active - 1); } }} className="h-[calc(100dvh-var(--header-h,3.25rem)-9rem)] min-h-[28rem] max-h-[52rem] snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-2xl border border-glass-border bg-card outline-none scrollbar-none">
      {items.map((item, index) => <section key={item.id} ref={el => { slideRefs.current[index] = el; }} data-short-index={index} aria-label={`Short ${index + 1}: ${item.title}`} aria-current={active === index ? 'true' : undefined} className="relative h-full w-full snap-start overflow-hidden bg-card">
        {failed.includes(item.id) ? <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center"><AlertCircle className="size-8 text-neon" /><p className="text-sm">हा Short चालला नाही. इंटरनेट तपासा किंवा MP4 (H.264/AAC) वापरा.</p><Button variant="outline" onClick={() => setFailed(list => list.filter(id => id !== item.id))}><RefreshCw />पुन्हा प्रयत्न करा</Button></div> : <video ref={el => { videoRefs.current[index] = el; }} src={item.videoUrl} aria-label={item.title} className="h-full w-full object-contain" playsInline loop controls preload={index === active ? 'auto' : 'metadata'} onError={() => setFailed(list => list.includes(item.id) ? list : [...list, item.id])} onPlay={() => setPaused(false)} onPause={() => { if (index === active) setPaused(true); }} />}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between bg-linear-to-b from-background/80 to-transparent p-3 pb-12">
          <span className="rounded-full bg-background/70 px-2.5 py-1 text-[11px] font-bold">{index + 1} / {items.length}</span>
          <div className="flex flex-col items-end"><Logo size="sm" /><LiveClock /></div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-background via-background/85 to-transparent p-4 pt-20 pr-16">
          <h2 className="text-lg font-bold leading-snug">{item.title}</h2>
          {item.caption && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.caption}</p>}
          <p className="mt-2 text-[11px] text-faint">पुढील Short साठी वर स्वाइप करा</p>
        </div>
        {!currentFailed && <button aria-label={paused ? 'Short चालवा' : 'Short थांबवा'} onClick={togglePlayback} className="absolute inset-x-0 top-1/3 bottom-1/3 grid place-items-center" >{paused && <span className="grid size-16 place-items-center rounded-full bg-background/70 backdrop-blur"><Play className="size-8" /></span>}</button>}
      </section>)}
    </div>
    <div className="absolute right-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2">
      <Button size="icon" variant="secondary" aria-label="मागील Short" disabled={active === 0} onClick={() => goTo(active - 1)}><ChevronUp /></Button>
      <Button size="icon" variant="secondary" aria-label="पुढील Short" disabled={active === items.length - 1} onClick={() => goTo(active + 1)}><ChevronDown /></Button>
      <Button size="icon" variant="secondary" aria-label={muted ? 'Short ची आवाज सुरू करा' : 'Short म्यूट करा'} onClick={muted ? enableSound : () => { const video = videoRefs.current[active]; if (video) video.muted = true; setMuted(true); }}>{muted ? <VolumeX /> : <Volume2 />}</Button>
    </div>
    {paused && !currentFailed && <Button className="absolute left-3 top-16 z-20" size="sm" onClick={togglePlayback}><Play />प्ले करा</Button>}
    {soundBlocked && !currentFailed && <Button className="absolute bottom-28 left-3 z-20" size="sm" onClick={enableSound}><Volume2 />आवाज सुरू करा</Button>}
  </div>;
}
