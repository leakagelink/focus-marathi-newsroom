import { useRef, useState } from 'react';
import { CheckCircle2, CloudUpload, FileVideo, Loader2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Glass, GlowButton, Pill, inputCls } from '@/components/ui/glass';
import { NewsVideo } from '@/components/NewsVideo';
import { supabase } from '@/integrations/supabase/client';
import { refreshCloud, useStore } from '@/lib/store';

const MAX_SHORT_BYTES = 100 * 1024 * 1024;

/** Shared by journalists and editors. Editors publish directly; journalists enter moderation. */
export function ShortsUpload({ onDone }: { onDone?: () => void }) {
  const userId = useStore(s => s.userId);
  const role = useStore(s => s.role);
  const isEditor = role === 'admin' || role === 'editor';
  const inputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [fileName, setFileName] = useState('');
  const [video, setVideo] = useState<{ path: string; url: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function upload(file: File) {
    if (!userId || uploading || saving) return;
    if (!file.type.startsWith('video/')) { toast.error('व्हिडिओ फाइल निवडा'); return; }
    if (file.size > MAX_SHORT_BYTES) { toast.error('Short व्हिडिओ 100MB पेक्षा लहान असावा'); return; }
    setUploading(true);
    setVideo(null);
    setFileName(file.name);
    try {
      const extension = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'mp4';
      const path = `${userId}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from('news-shorts').upload(path, file, { contentType: file.type });
      if (error) throw error;
      const { data, error: signError } = await supabase.storage.from('news-shorts').createSignedUrl(path, 3600);
      if (signError || !data?.signedUrl) throw signError ?? new Error('व्हिडिओ प्रिव्ह्यू उपलब्ध नाही');
      setVideo({ path, url: data.signedUrl });
      toast.success('Short व्हिडिओ तयार आहे');
    } catch (error) {
      setFileName('');
      toast.error(error instanceof Error ? error.message : 'Short अपलोड झाला नाही');
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    const cleanTitle = title.trim();
    if (!userId || !video || uploading || saving) return;
    if (cleanTitle.length < 3) { toast.error('Short चे शीर्षक किमान 3 अक्षरांचे असावे'); return; }
    if (caption.length > 500) { toast.error('वर्णन जास्तीत जास्त 500 अक्षरांचे असावे'); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from('shorts').insert({
        creator_id: userId,
        title: cleanTitle,
        caption: caption.trim(),
        video_path: video.path,
        status: isEditor ? 'approved' : 'pending',
      }).select('id').single();
      if (error) throw error;
      await refreshCloud();
      toast.success(isEditor ? 'Short प्रकाशित झाला' : 'Short मंजुरीसाठी पाठवला');
      setTitle(''); setCaption(''); setFileName(''); setVideo(null);
      onDone?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Short जतन झाला नाही');
    } finally {
      setSaving(false);
    }
  }

  return <Glass className="space-y-3 p-3">
    <div className="flex items-center justify-between gap-2">
      <div><h3 className="font-bold">नवीन Short अपलोड करा</h3><p className="text-xs text-muted-foreground">उभा (9:16) व्हिडिओ · जास्तीत जास्त 100MB</p></div>
      <Pill tone={isEditor ? 'green' : 'amber'}>{isEditor ? 'थेट प्रकाशन' : 'मंजुरी आवश्यक'}</Pill>
    </div>
    <input ref={inputRef} type="file" accept="video/*" hidden disabled={uploading || saving} onChange={e => { const file = e.target.files?.[0]; if (file) void upload(file); e.target.value = ''; }} />
    {video ? <div className="space-y-2">
      <NewsVideo src={video.url} label="नवीन Short प्रिव्ह्यू" className="mx-auto aspect-[9/16] h-64 max-w-full rounded-xl bg-card" />
      <div className="flex items-center justify-between gap-2 text-xs"><span className="flex min-w-0 items-center gap-1 truncate"><CheckCircle2 className="size-4 shrink-0 text-success" />{fileName}</span><Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => inputRef.current?.click()}><Upload />बदला</Button></div>
    </div> : <button type="button" disabled={uploading || saving} onClick={() => inputRef.current?.click()} className="flex min-h-32 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-glass-border bg-card/60 p-4 text-center transition hover:border-primary/50 disabled:opacity-60">
      {uploading ? <Loader2 className="size-8 animate-spin text-neon" /> : <FileVideo className="size-8 text-neon" />}
      <span className="text-sm font-semibold">{uploading ? 'Short अपलोड होत आहे…' : 'Short व्हिडिओ निवडा'}</span>
      {fileName && <span className="max-w-full truncate text-xs text-muted-foreground">{fileName}</span>}
    </button>}
    <label className="block text-xs font-semibold">Short चे शीर्षक<input className={`${inputCls} mt-1`} value={title} maxLength={120} onChange={e => setTitle(e.target.value)} placeholder="उदा. कराड बाजारातील आजची घडामोड" /></label>
    <label className="block text-xs font-semibold">वर्णन (ऐच्छिक)<textarea className={`${inputCls} mt-1 min-h-20 resize-none`} value={caption} maxLength={500} onChange={e => setCaption(e.target.value)} placeholder="Short विषयी थोडक्यात माहिती…" /></label>
    <GlowButton className="w-full" disabled={!video || uploading || saving || title.trim().length < 3} onClick={() => void submit()}>
      {saving ? <Loader2 className="animate-spin" /> : <CloudUpload />}{saving ? 'जतन होत आहे…' : isEditor ? 'Short प्रकाशित करा' : 'Short मंजुरीसाठी पाठवा'}
    </GlowButton>
  </Glass>;
}
