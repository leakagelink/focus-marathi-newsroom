import { mainCategories, subCategories } from '@/lib/categories';
import { useMemo, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Clapperboard, CloudUpload, Loader2, Play, Upload, Wallet, X, FileVideo, ListChecks, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Glass, GlowButton, Logo, Pill, inputCls } from "@/components/ui/glass";
import { actions, earnings, refreshCloud, useStore } from "@/lib/store";
import { ASSEMBLY_REGIONS, CONSTITUENCIES, DISTRICTS, districtName } from "@/data/maharashtra";
import { CATEGORIES } from "@/data/mock";
import { captureVideoFrame } from "@/lib/video-thumbnail";
import type { Category, ClipType, NewsStatus } from "@/types";
import { AccountForm } from '@/components/AccountForm';
import { supabase } from '@/integrations/supabase/client';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/ui/button';
import { ProfileEditor } from './ProfileEditor';
import { sampleNews } from '@/lib/sample-news';
import { NewsVideo } from '@/components/NewsVideo';
import { CLIP_DURATION_SECONDS, getScriptWordStatus } from '@/lib/news-validation';
import { ShortsUpload } from '@/components/shorts/ShortsUpload';

const CLIPS: { k: ClipType; t: string }[] = [
  { k: "location", t: "Location Visual" },
  { k: "anchor", t: "Anchoring" },
  { k: "byte1", t: "First Byte" },
  { k: "byte2", t: "Second Byte" },
];
const ME = "j1";
type JTab = "upload" | "shorts" | "list" | "earn" | "profile";

export function JournalistApp() {
  const userId = useStore(s => s.userId);
  const ready = useStore(s => s.ready);
  const profileError = useStore(s => s.profileError);
  const [tab, setTab] = useState<JTab>("upload");
  const [history, setHistory] = useState<JTab[]>([]);
  const me = useStore((s) => s.journalists.find((j) => j.id === userId));
  const mine = useStore((s) => s.news.filter((n) => n.reporterId === userId));
  if (!ready) return <p className="p-4">कृपया थांबा…</p>;
  if (!userId) return <AccountForm />;
  if (!me) return profileError ? <div className="space-y-3 p-4" role="alert"><p>प्रोफाइल लोड झाली नाही.</p><Button onClick={() => void refreshCloud()}>पुन्हा प्रयत्न करा</Button></div> : <p className="p-4">प्रोफाइल लोड होत आहे…</p>;
  // In-app back: previous section first, and the login screen once at the start.
  const go = (k: JTab) => { setHistory((h) => [...h, tab]); setTab(k); };
  const back = () => {
    const prev = history.at(-1);
    setHistory((h) => h.slice(0, -1));
    if (prev) setTab(prev);
    else setTab('upload');
  };
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-40 flex shrink-0 items-center gap-2 border-b border-glass-border bg-background px-3 py-1">
        <button onClick={back} aria-label="मागें" title="मागें" className="glass grid size-8 shrink-0 place-items-center rounded-xl text-muted-foreground transition hover:border-primary/50 hover:text-foreground active:scale-95"><ArrowLeft className="size-4" /></button>
        <h2 className="flex-1 text-center font-bold">पत्रकार पोर्टल</h2>
        <span className="w-8" />
      </header>
      <div className="flex-1 space-y-3 px-3 pb-4">
      <Glass className="flex items-center gap-3 p-3">
        <UserRound className="size-10 text-neon" />
        <div className="flex-1 text-xs">
          <div className="text-sm font-bold">{me.name}</div>
          <div className="text-muted-foreground">{me.role}</div>
          <div className="text-faint">{me.districtId ? districtName(me.districtId) : 'जिल्हा निवडलेला नाही'}</div>
        </div>
        <Pill tone="green">सक्रिय</Pill>
      </Glass>
      <div className="grid grid-cols-2 gap-2">
        <Glass className="p-2.5 text-center"><div className="text-xl font-bold">{mine.length}</div><div className="text-[10px] text-muted-foreground">एकूण सबमिट</div></Glass>
        <Glass red className="p-2.5 text-center"><div className="text-xl font-bold">{mine.filter((n) => ['approved','broadcasted'].includes(n.status)).length}</div><div className="text-[10px] text-muted-foreground">मंजूर बातम्या</div></Glass>
      </div>
      {tab === "upload" && <UploadForm onDone={() => setTab("list")} />}
      {tab === "shorts" && <MyShorts />}
      {tab === "list" && <MyUploads />}
      {tab === "earn" && <Earnings />}
      {tab === "profile" && <ProfileEditor />}
      </div>
      <nav className="sticky bottom-0 z-30 grid grid-cols-5 border-t border-glass-border bg-card/95 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 text-[9px] backdrop-blur">
        {([["upload", CloudUpload, "बातमी"], ["shorts", Clapperboard, "Shorts"], ["list", ListChecks, "अपलोड"], ["earn", Wallet, "कमाई"], ["profile", UserRound, "प्रोफाइल"]] as const).map(([k, I, l]) => (
          <button key={k} onClick={() => go(k)} className={`flex flex-col items-center gap-0.5 ${tab === k ? "text-neon" : "text-muted-foreground"}`}><I className="size-5" />{l}</button>
        ))}
      </nav>
    </div>
  );
}

function UploadForm({ onDone }: { onDone: () => void }) {
  const userId = useStore(s => s.userId);
  const paths = useRef<Partial<Record<ClipType,string>>>({});
  const content = useStore(s=>s.content.filter(c=>c.active));
  const categoryRows = content.filter(c=>c.kind==='category');
  const availableCategories = mainCategories(categoryRows).map(c=>c.name);
  const [subCat, setSubCat] = useState('');
  const availableDistricts = content.filter(c=>c.kind==='district').map(c=>({id:String(c.data['code']||c.name),name:c.name,region:String(c.data['region'] ?? '')}));
  const dbRegions = content.filter(c=>c.kind==='region').map(c=>({id:String(c.data['code']||c.name),name:c.name,seats:Number(c.data['seats'])||0}));
  const regions = dbRegions.length ? dbRegions.map(r=>({...r,districtIds:availableDistricts.length ? availableDistricts.filter(d=>d.region===r.id).map(d=>d.id) : ASSEMBLY_REGIONS.find(a=>a.id===r.id)?.districtIds ?? []})) : ASSEMBLY_REGIONS;
  const dbSeats = content.filter(c=>c.kind==='constituency').map(c=>({id:c.id,name:c.name,districtId:String(c.data['district'] ?? '')}));
  const allSeats = dbSeats.length ? dbSeats : CONSTITUENCIES;
  const [prog, setProg] = useState<Record<ClipType, number>>({ location: 0, anchor: 0, byte1: 0, byte2: 0 });
  const [preview, setPreview] = useState<{ k: ClipType; url: string } | null>(null);
  const [urls, setUrls] = useState<Partial<Record<ClipType, string>>>({});
  const [script, setScript] = useState("");
  const [headline, setHeadline] = useState("");
  const [textOnly, setTextOnly] = useState(false);
  const [district, setDistrict] = useState("satara");
  const seats = useMemo(() => allSeats.filter((c) => c.districtId === district), [allSeats, district]);
  const [seat, setSeat] = useState("कराड दक्षिण");
  const [region, setRegion] = useState("western");
  const regionDistricts = (availableDistricts.length?availableDistricts:DISTRICTS).filter(d => regions.find(r=>r.id===region)?.districtIds.includes(d.id) ?? true);
  const pickDistrict = (id: string) => { setDistrict(id); setSeat(allSeats.find((c) => c.districtId === id)?.name ?? ''); };
  const [cat, setCat] = useState<Category>("शेती");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pending = useRef<ClipType | null>(null);
  const uploading = useRef(new Set<ClipType>());
  const thumb = useRef<string>('');
  const scriptStatus = getScriptWordStatus(script);
  const { words } = scriptStatus;
  const scriptMessage = scriptStatus.missing ? `आणखी ${scriptStatus.missing} शब्द जोडा (किमान 80 शब्द).` : scriptStatus.excess ? `${scriptStatus.excess} शब्द कमी करा (जास्तीत जास्त 100 शब्द).` : '';

  const startUpload = async (k: ClipType, file: File) => {
    if (!userId || busy || uploading.current.has(k)) return;
    if (!file.type.startsWith('video/')) { toast.error('व्हिडिओ फाइल निवडा'); return; }
    uploading.current.add(k);
    delete paths.current[k];
    setUrls(u => ({...u, [k]:undefined}));
    setProg(s => ({...s,[k]:1}));
    try {
    const path = `${userId}/${crypto.randomUUID()}/${k}.${file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g,'') || 'mp4'}`;
    const {error} = await supabase.storage.from('news-clips').upload(path,file,{contentType:file.type});
    if(error) throw error;
    const {data,error:signError} = await supabase.storage.from('news-clips').createSignedUrl(path,3600);
    if(signError || !data?.signedUrl) throw signError ?? new Error('व्हिडिओ प्रिव्ह्यू उपलब्ध नाही');
    paths.current[k]=path;
    setUrls(u=>({...u,[k]:data.signedUrl})); setProg(s=>({...s,[k]:100}));
    if (k === 'location' || !thumb.current) void captureVideoFrame(file).then(async blob => {
      if (!blob) return;
      const tp = `${userId}/${crypto.randomUUID()}.jpg`;
      const { error: te } = await supabase.storage.from('news-thumbs').upload(tp, blob, { contentType: 'image/jpeg' });
      if (!te && (k === 'location' || !thumb.current)) thumb.current = tp;
    });
    } catch(e) { setProg(s=>({...s,[k]:0})); toast.error(e instanceof Error ? e.message : 'व्हिडिओ अपलोड झाला नाही'); }
    finally { uploading.current.delete(k); }
  };
  const pick = (k: ClipType) => { pending.current = k; fileRef.current?.click(); };

  const submit = async () => {
    if (busy) return;
    if (uploading.current.size) { toast.error('व्हिडिओ अपलोड पूर्ण होऊ द्या'); return; }
    const missing = CLIPS.filter((c) => prog[c.k] < 100);
    if (!textOnly && missing.length) { toast.error(`अनिवार्य क्लिप बाकी: ${missing.map((m) => m.t).join(", ")}`); return; }
    if (headline.trim().length < 10) { toast.error("कृपया बातमीचे शीर्षक टाका"); return; }
    if (!scriptStatus.valid) return;
    setBusy(true);
    try {
      const id = await actions.submitNews({ id:'', headline: headline.trim(), script: script.trim(), category: subCat || cat, districtId: district, constituency: seat, reporterId: userId ?? '', clipPaths:textOnly ? {} : paths.current,
        createdAt: new Date().toISOString(), status: "pending", importance: "normal", image: textOnly ? "" : thumb.current,
        clips: { location: !textOnly, anchor: !textOnly, byte1: !textOnly, byte2: !textOnly }, urgent: false, aiVoice: false, views: 0 });
      setDone(id);
    } catch(e) { toast.error(e instanceof Error ? e.message : 'अपलोड अयशस्वी'); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-3">
      <h3 className="font-bold">नवीन बातमी अपलोड करा</h3>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="बातमी प्रकार">
        <Button variant={textOnly ? 'outline' : 'default'} aria-pressed={!textOnly} disabled={busy} onClick={() => setTextOnly(false)}><FileVideo />व्हिडिओ बातमी</Button>
        <Button variant={textOnly ? 'default' : 'outline'} aria-pressed={textOnly} disabled={busy || Object.values(prog).some(p => p > 0 && p < 100)} onClick={() => setTextOnly(true)}><ListChecks />मजकूर बातमी</Button>
      </div>
      <input ref={fileRef} type="file" accept="video/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f && pending.current) void startUpload(pending.current, f); e.target.value = ""; }} />
      {!textOnly && CLIPS.map((c, i) => {
        const p = prog[c.k];
        return (
          <Glass key={c.k} className="flex items-center gap-2.5 p-2">
            <span className="grid size-6 place-items-center rounded-full bg-primary text-xs font-bold">{i + 1}</span>
            <div className="flex-1 text-xs"><div className="font-semibold">{c.t} <span className="text-neon">*</span></div><div className="text-faint">({CLIP_DURATION_SECONDS[c.k]} सेकंद)</div>
              {p > 0 && p < 100 && <div className="mt-1 h-1 overflow-hidden rounded bg-glass"><div className="h-full bg-primary transition-all" style={{ width: `${p}%` }} /></div>}
            </div>
            {p >= 100 ? (
              <div className="flex items-center gap-1"><Button variant="ghost" className="relative h-auto p-0" aria-label={`${c.t} प्रिव्ह्यू`} onClick={() => { const url=urls[c.k]; if(url) setPreview({ k:c.k,url }); }}><NewsVideo src={urls[c.k]} label={`${c.t} प्रिव्ह्यू`} preview className="h-11 w-16 rounded-md object-cover" /><Play className="pointer-events-none absolute inset-0 m-auto size-4" /></Button><Button size="icon" variant="ghost" title="व्हिडिओ बदला" aria-label={`${c.t} बदला`} disabled={busy} onClick={()=>pick(c.k)}><Upload className="size-4" /></Button></div>
            ) : (
              <div className="flex gap-1">
                <Button size="sm" variant="outline" disabled={busy || p>0} aria-label={`${c.t} फाइल`} onClick={() => pick(c.k)}><Upload className="size-3" /> फाइल</Button>
              </div>
            )}
            {p >= 100 && <CheckCircle2 className="size-5 text-success" />}
          </Glass>
        );
      })}
      <input className={inputCls} placeholder="बातमीचे शीर्षक" value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={120} />
      <select aria-label="विभाग" className={`${inputCls} bg-card`} value={region} onChange={(e) => { setRegion(e.target.value); const first = regions.find(r=>r.id===e.target.value)?.districtIds[0]; if (first) pickDistrict(first); }}>
        {regions.map(r => <option key={r.id} value={r.id}>{r.name} ({r.seats.toLocaleString('mr-IN')})</option>)}
      </select>
      <div className="grid grid-cols-2 gap-2">
        <select aria-label="जिल्हा" className={`${inputCls} bg-card`} value={district} onChange={(e) => pickDistrict(e.target.value)}>
          {regionDistricts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select className={`${inputCls} bg-card`} value={seat} onChange={(e) => setSeat(e.target.value)}>
          {seats.map((c) => <option key={c.id}>{c.name}</option>)}
        </select>
      </div>
      <select className={`${inputCls} bg-card`} value={cat} onChange={(e) => { setCat(e.target.value as Category); setSubCat(''); }}>{(availableCategories.length?availableCategories:CATEGORIES).map((c) => <option key={c}>{c}</option>)}</select>
      {subCategories(categoryRows,cat).length>0 && <select aria-label="उप-वर्ग" className={`${inputCls} bg-card`} value={subCat} onChange={(e) => setSubCat(e.target.value)}><option value="">उप-वर्ग (ऐच्छिक)</option>{subCategories(categoryRows,cat).map(s => <option key={s.id}>{s.name}</option>)}</select>}
      <div>
        <label htmlFor="news-script" className="mb-1 block text-xs font-semibold">बातमीची स्क्रिप्ट <span className="text-faint">(80 - 100 शब्द)</span></label>
        <textarea id="news-script" aria-describedby="news-script-status" aria-invalid={script.length > 0 && !scriptStatus.valid} className={`${inputCls} h-24 resize-none`} value={script} onChange={(e) => setScript(e.target.value)} placeholder="सातारा जिल्ह्यातील कराड तालुक्यातील..." />
        <div className="flex justify-between text-[10px] text-faint">
          <Button variant="link" size="sm" className="h-auto p-0 text-[10px] text-neon" onClick={() => { setHeadline(sampleNews.headline); setScript(sampleNews.script); }}>नमुना भरा</Button>
          <span className={!scriptStatus.valid ? "text-neon" : "text-success"}>{words} / 100 शब्द · {script.length} अक्षरे</span>
        </div>
        <p id="news-script-status" role="status" className={`mt-1 text-xs ${scriptStatus.valid ? 'text-success' : 'text-neon'}`}>{scriptMessage || 'स्क्रिप्टची शब्दसंख्या योग्य आहे.'}</p>
      </div>
      <GlowButton className="w-full py-3 text-base" onClick={submit} disabled={busy || !scriptStatus.valid || Object.values(prog).some(p=>p>0 && p<100)}>
        {busy ? <Loader2 className="size-5 animate-spin" /> : <CloudUpload className="size-5" />}{busy ? "अपलोड होत आहे..." : "बातमी अपलोड करा"}
      </GlowButton>

      {preview && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-background/80 p-4 backdrop-blur" onClick={() => setPreview(null)}>
          <Glass className="w-full p-2" onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex justify-between px-1 text-xs"><span>प्रिव्ह्यू</span><X className="size-4 cursor-pointer" onClick={() => setPreview(null)} /></div>
            <NewsVideo src={preview.url} label={`${preview.k} प्रिव्ह्यू`} autoPlay className="aspect-video w-full rounded-lg" />
          </Glass>
        </div>
      )}
      {done && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-background/80 p-6 backdrop-blur">
          <Glass red className="w-full p-5 text-center animate-in zoom-in-95">
            <CheckCircle2 className="mx-auto size-14 text-success" />
            <h3 className="mt-3 text-lg font-bold">बातमी यशस्वीरीत्या अपलोड झाली!</h3>
            <p className="mt-1 text-xs text-muted-foreground">ट्रॅकिंग आयडी</p>
            <p className="font-mono text-xl font-bold text-neon">{done}</p>
            <p className="mt-2 text-xs text-muted-foreground">संपादकीय मंजुरीसाठी पाठवली. Admin Panel → News Approvals मध्ये पहा.</p>
            <GlowButton className="mt-4 w-full" onClick={() => { setDone(null); onDone(); }}>माझे अपलोड पहा</GlowButton>
          </Glass>
        </div>
      )}
    </div>
  );
}

const statusMeta: Record<NewsStatus, { l: string; tone: "amber" | "green" | "red" | "gray" }> = {
  pending: { l: "प्रलंबित", tone: "amber" }, approved: { l: "मंजूर", tone: "green" }, rejected: { l: "नाकारली", tone: "red" },
  revision: { l: "सुधारणा हवी", tone: "amber" }, broadcasted: { l: "प्रसारित", tone: "red" },
};
export { statusMeta };

function MyShorts() {
  const shorts = useStore(s => (s.shorts ?? []).filter(short => short.creatorId === s.userId));
  return <div className="space-y-3">
    <ShortsUpload />
    <div className="space-y-2">
      <h3 className="font-bold">माझे Shorts</h3>
      {shorts.map(short => <Glass key={short.id} className="flex items-start gap-2 p-3 text-xs">
        <Clapperboard className="mt-0.5 size-4 shrink-0 text-neon" />
        <div className="min-w-0 flex-1"><p className="break-words font-semibold">{short.title}</p><p className="mt-1 text-faint">{new Date(short.createdAt).toLocaleDateString('mr-IN')}</p></div>
        <Pill tone={statusMeta[short.status].tone}>{statusMeta[short.status].l}</Pill>
      </Glass>)}
      {!shorts.length && <p className="py-5 text-center text-xs text-faint">अजून Shorts अपलोड केलेले नाहीत</p>}
    </div>
  </div>;
}

function MyUploads() {
  const [f, setF] = useState<NewsStatus | "all">("all");
  const mine = useStore((s) => s.news.filter((n) => n.reporterId === s.userId));
  const list = mine.filter((n) => f === "all" || n.status === f || (f === "rejected" && n.status === "revision"));
  return (
    <div className="space-y-2">
      <div className="flex gap-1 overflow-x-auto">
        {(["all", "pending", "approved", "rejected", "broadcasted"] as const).map((k) => (
          <button key={k} onClick={() => setF(k)} className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] ${f === k ? "bg-primary" : "glass text-muted-foreground"}`}>{k === "all" ? "सर्व" : statusMeta[k].l}</button>
        ))}
      </div>
      {list.map((n) => (
        <Glass key={n.id} className="p-2.5 text-xs">
          <div className="flex items-start gap-2"><FileVideo className="mt-0.5 size-4 text-neon" /><div className="flex-1 font-semibold">{n.headline}</div><Pill tone={statusMeta[n.status].tone}>{statusMeta[n.status].l}</Pill></div>
          <div className="mt-1 text-faint">{n.id} · {n.constituency}</div>
          {n.feedback && <div className="mt-1.5 rounded-lg bg-primary/10 p-2 text-neon">संपादक: {n.feedback}</div>}
        </Glass>
      ))}
      {!list.length && <p className="py-6 text-center text-xs text-faint">काहीही नाही</p>}
    </div>
  );
}

function Earnings() {
  const p = useStore((s) => s.payments.find((x) => x.journalistId === s.userId));
  if (!p) return <Glass className="p-4 text-sm">मानधन नोंद उपलब्ध नाही. पेमेंट सेवा अद्याप जोडलेली नाही.</Glass>;
  return (
    <Glass red className="space-y-2 p-4 text-sm">
      <div className="font-bold">मासिक कमाई · {p.month}</div>
      {[["निश्चित मानधन", p.base], [`मंजूर बातम्या (${p.stories} × ₹200)`, p.stories * 200], [`एक्सक्लुझिव्ह (${p.exclusives} × ₹500)`, p.exclusives * 500]].map(([l, v]) => (
        <div key={l as string} className="flex justify-between text-xs"><span className="text-muted-foreground">{l}</span><span>₹{(v as number).toLocaleString("en-IN")}</span></div>
      ))}
      <div className="flex justify-between border-t border-glass-border pt-2 font-bold"><span>एकूण</span><span className="text-neon">₹{earnings(p).toLocaleString("en-IN")}</span></div>
      <Pill tone={p.status === "paid" ? "green" : "amber"}>{p.status === "paid" ? "Paid" : "Processing"}</Pill>
    </Glass>
  );
}
