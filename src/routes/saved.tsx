import { supabase } from "@/integrations/supabase/client";
import { companyLink } from "@/lib/company-slug";
import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Bookmark, Trash2 } from 'lucide-react';
import { Shell } from '@/components/Shell';
import { Button } from '@/components/Button';
import { pageHead } from '@/lib/seo';
export const Route = createFileRoute('/saved')({
  head: () =>
    pageHead({
      title: 'Saved Roles — GrinderResume',
      description: 'Keep selected company roles and your application progress privately in GrinderResume.',
      path: '/saved',
    }),
  component: SavedPage,
});
function SavedPage(){
  const [rows,setRows]=useState<{id:string;company:string;title:string;url:string;status:string}[]>([]);const [ready,setReady]=useState(false);const [signedIn,setSignedIn]=useState(false);const [error,setError]=useState('');
  useEffect(()=>{let cancelled=false;supabase.auth.getSession().then(async({data})=>{if(cancelled)return;setSignedIn(!!data.session);if(data.session){const r=await supabase.from('saved_roles').select('*').order('created_at',{ascending:false});if(cancelled)return;if(r.error)setError('Saved roles could not load.');else setRows(r.data||[]);}setReady(true);});return()=>{cancelled=true;};},[]);
  return <Shell><div className="py-8"><h1 className="font-display text-5xl">Saved roles</h1></div>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{!ready?<p>Loading…</p>:!signedIn?<Link to="/resume" className="underline">Sign in to view saved roles</Link>:!rows.length?<div className="border-y py-10"><Bookmark className="mb-4 h-7 w-7 text-muted-foreground"/><p>No saved roles yet.</p><Link to="/" className="mt-4 inline-block text-sm underline">Explore companies</Link></div>:rows.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-4 border-b py-5"><div className="min-w-0"><p className="text-xs text-muted-foreground">{r.company}</p><h2 className="break-words font-semibold">{r.title}</h2><div className="mt-2 flex flex-wrap gap-4 text-xs"><Link {...companyLink(r.company)}>Revisit company</Link><Link to="/resume" search={{job:r.url,target:`${r.title} at ${r.company}`.slice(0,200)}}>Prepare application</Link><Link to="/quiz" search={{company:r.company,role:r.title,url:r.url}}>Start Fit Quiz</Link><a href={r.url} target="_blank" rel="noreferrer" className="underline">Source</a></div></div><div className="flex items-center gap-3"><select aria-label={`Status for ${r.title}`} value={r.status} onChange={async e=>{const status=e.target.value;const {error}=await supabase.from('saved_roles').update({status}).eq('id',r.id);if(error)setError('Status could not save.');else setRows(old=>old.map(x=>x.id===r.id?{...x,status}:x));}} className="rounded-md border bg-glass-strong p-2 text-sm">{['Saved','Preparing','Applied','Interviewing','Closed'].map(s=><option key={s}>{s}</option>)}</select><Button aria-label={`Remove ${r.title}`} title="Remove saved role" onClick={async()=>{const {error}=await supabase.from('saved_roles').delete().eq('id',r.id);if(error)setError('Role could not be removed.');else setRows(old=>old.filter(x=>x.id!==r.id));}}><Trash2 className="h-4 w-4"/></Button></div></div>)}</Shell>;
}
