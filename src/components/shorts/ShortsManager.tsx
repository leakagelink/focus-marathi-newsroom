import { useState } from 'react';
import { Check, Loader2, Pencil, Play, Save, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Glass, Pill, inputCls } from '@/components/ui/glass';
import { NewsVideo } from '@/components/NewsVideo';
import { supabase } from '@/integrations/supabase/client';
import { refreshCloud, useStore } from '@/lib/store';
import type { ShortStatus } from '@/types';

const labels: Record<ShortStatus, string> = { pending: 'प्रलंबित', approved: 'मंजूर', rejected: 'नाकारला' };

export function ShortsManager() {
  const shorts = useStore(s => s.shorts ?? []);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');

  async function run(task: () => Promise<void>, success: string) {
    if (busy) return;
    setBusy(true);
    try { await task(); await refreshCloud(); toast.success(success); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'बदल जतन झाला नाही'); }
    finally { setBusy(false); }
  }
  const setStatus = (id: string, status: ShortStatus) => run(async () => {
    const { error } = await supabase.from('shorts').update({ status }).eq('id', id).select('id').single();
    if (error) throw error;
  }, status === 'approved' ? 'Short मंजूर व प्रकाशित झाला' : 'Short नाकारला');

  return <section className="space-y-3 border-t border-glass-border pt-4">
    <div><h2 className="font-bold">Shorts मंजुरी व व्यवस्थापन</h2><p className="text-xs text-muted-foreground">प्रत्येक Short लगेच मंजूर, नाकार, संपादित किंवा हटवता येतो.</p></div>
    {busy && <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-4 animate-spin" />बदल जतन होत आहे…</p>}
    <div className="space-y-2">
      {shorts.map(short => <Glass key={short.id} className="space-y-2 p-3">
        <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><h3 className="break-words text-sm font-semibold">{short.title}</h3><p className="mt-1 text-[11px] text-faint">{new Date(short.createdAt).toLocaleString('mr-IN')}</p></div><Pill tone={short.status === 'approved' ? 'green' : short.status === 'rejected' ? 'red' : 'amber'}>{labels[short.status]}</Pill></div>
        {short.caption && <p className="whitespace-pre-wrap text-xs text-muted-foreground">{short.caption}</p>}
        {preview === short.id && <NewsVideo src={short.videoUrl} label={`${short.title} प्रिव्ह्यू`} className="mx-auto aspect-[9/16] h-64 max-w-full rounded-xl" />}
        {editing === short.id ? <div className="space-y-2 rounded-lg bg-card p-2">
          <input aria-label="Short शीर्षक" className={inputCls} maxLength={120} value={title} onChange={e => setTitle(e.target.value)} />
          <textarea aria-label="Short वर्णन" className={`${inputCls} min-h-20`} maxLength={500} value={caption} onChange={e => setCaption(e.target.value)} />
          <div className="flex gap-2"><Button size="sm" disabled={busy || title.trim().length < 3} onClick={() => void run(async () => { const { error } = await supabase.from('shorts').update({ title: title.trim(), caption: caption.trim() }).eq('id', short.id).select('id').single(); if (error) throw error; setEditing(null); }, 'Short जतन झाला')}><Save />जतन</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => setEditing(null)}><X />रद्द</Button></div>
        </div> : <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setPreview(preview === short.id ? null : short.id)}><Play />{preview === short.id ? 'प्रिव्ह्यू लपवा' : 'प्रिव्ह्यू'}</Button>
          {short.status !== 'approved' && <Button size="sm" disabled={busy} onClick={() => void setStatus(short.id, 'approved')}><Check />मंजूर व प्रकाशित</Button>}
          {short.status !== 'rejected' && <Button size="sm" variant="outline" disabled={busy} onClick={() => void setStatus(short.id, 'rejected')}><X />नकार</Button>}
          <Button size="sm" variant="outline" disabled={busy} onClick={() => { setEditing(short.id); setTitle(short.title); setCaption(short.caption); }}><Pencil />संपादन</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => { if (!window.confirm('हा Short कायमचा हटवायचा?')) return; void run(async () => { const { error } = await supabase.from('shorts').delete().eq('id', short.id).select('id').single(); if (error) throw error; await supabase.storage.from('news-shorts').remove([short.videoPath]); }, 'Short हटवला'); }}><Trash2 />हटवा</Button>
        </div>}
      </Glass>)}
      {!shorts.length && <p className="py-8 text-center text-sm text-faint">अजून Shorts नाहीत</p>}
    </div>
  </section>;
}
