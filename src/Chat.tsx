import {useEffect,useRef,useState} from 'react'
import {Link,useParams} from 'react-router-dom'
import {db,run,upload,mediaUrl,Avatar,Profile} from './lib'

export default function Chat({me}:{me:Profile}){
 const {name}=useParams()
 const [all,setAll]=useState<any[]>([]),[other,setOther]=useState<Profile|null>(null),[body,setBody]=useState(''),[busy,setBusy]=useState(false)
 const end=useRef<HTMLDivElement>(null)
 const load=async()=>{const r=await run(db.from('messages').select('*,from:profiles!sender(*),to:profiles!recipient(*)').order('created_at',{ascending:false}).limit(300));setAll((r.data??[]).reverse())}
 useEffect(()=>{
  load()
  const ch=db.channel('dm').on('postgres_changes',{event:'*',schema:'public',table:'messages'},load).subscribe()
  return ()=>{db.removeChannel(ch)}
 },[])
 useEffect(()=>{setOther(null);if(name)run(db.from('profiles').select('*').eq('username',name).maybeSingle()).then(r=>setOther(r.data))},[name])
 const thread=all.filter(m=>m.sender===other?.id||m.recipient===other?.id)
 useEffect(()=>{
  end.current?.scrollIntoView({block:'nearest'})
  if(thread.some(m=>m.recipient===me.id&&!m.read_at))run(db.from('messages').update({read_at:new Date().toISOString()}).eq('sender',other!.id).eq('recipient',me.id).is('read_at',null)).then(load)
 },[thread.length,other])
 async function send(text:string,file?:File){
  setBusy(true)
  const media_path=file?await upload(me.id,file):null
  if(!file||media_path){const r=await run(db.from('messages').insert({recipient:other!.id,body:text,media_path}));if(!r.error){if(!file)setBody('');load()}}
  setBusy(false)
 }
 const people=new Map<string,{p:Profile;unread:number}>()
 for(const m of [...all].reverse()){
  const p=m.sender===me.id?m.to:m.from,x=people.get(p.id)??{p,unread:0}
  if(m.recipient===me.id&&!m.read_at)x.unread++
  people.set(p.id,x)
 }
 if(!name)return <section className="card"><h1 className="font-bold text-lg">Messages</h1>
  {people.size===0&&<p className="opacity-60">No chats yet. Open someone’s profile and tap Message.</p>}
  {[...people.values()].map(({p,unread})=><Link key={p.id} to={`/chat/${p.username}`} className="flex items-center gap-3 py-2"><Avatar p={p}/>{p.username}{unread>0&&<span className="btn ml-auto">{unread}</span>}</Link>)}</section>
 if(!other)return <p className="card">Looking for that user…</p>
 return <section className="card flex flex-col gap-2 h-[calc(100dvh-110px)]">
  <header className="flex items-center gap-3"><Link to="/chat">← Back</Link><Avatar p={other}/><Link to={`/u/${other.username}`} className="font-semibold">{other.username}</Link></header>
  <div className="flex-1 overflow-y-auto space-y-2">
   {thread.map(m=><div key={m.id} className={`w-fit max-w-[80%] rounded-2xl px-3 py-2 break-words ${m.sender===me.id?'ml-auto bg-[#8b35ff]':'bg-[#221a40]'}`}>
    {m.body}{m.media_path&&<img src={mediaUrl(m.media_path)} alt="Shared" className="max-h-52 rounded-lg"/>}
    <div className="text-[10px] opacity-60">{new Date(m.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}{m.sender===me.id&&m.read_at&&' · Seen'}</div></div>)}
   <div ref={end}/></div>
  <form className="flex gap-2" onSubmit={e=>{e.preventDefault();if(body.trim())send(body.trim())}}>
   <input className="field min-w-0" aria-label="Message" placeholder="Message…" maxLength={2000} value={body} onChange={e=>setBody(e.target.value)}/>
   <label className="btn ghost">GIF/Photo<input type="file" hidden accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>{const f=e.target.files?.[0];if(f)send('',f);e.target.value=''}}/></label>
   <button className="btn" disabled={busy}>Send</button></form>
 </section>
}
