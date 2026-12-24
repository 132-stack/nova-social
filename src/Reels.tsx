import {useEffect,useRef,useState,ComponentType} from 'react'
import {Link} from 'react-router-dom'
import {Heart,MessageCircle,Send,Volume2,VolumeX,Plus,X} from 'lucide-react'
import {db,run,toast,mediaUrl,Avatar,Profile} from './lib'
import {Composer} from './Feed'
type F=ComponentType<{me:string;id:string}>

function Reel({p,me,Follow,muted,setMuted,reload}:{p:any;me:Profile;Follow:F;muted:boolean;setMuted:(m:boolean)=>void;reload:()=>Promise<void>}){
 const box=useRef<HTMLElement>(null),video=useRef<HTMLVideoElement>(null)
 const [active,setActive]=useState(false),[near,setNear]=useState(false),[list,setList]=useState<any[]|null>(null),[body,setBody]=useState('')
 useEffect(()=>{
  const a=new IntersectionObserver(([e])=>setActive(e.intersectionRatio>=.6),{threshold:.6})
  const n=new IntersectionObserver(([e])=>e.isIntersecting&&setNear(true),{rootMargin:'100%'})
  a.observe(box.current!);n.observe(box.current!)
  return ()=>{a.disconnect();n.disconnect()}
 },[])
 useEffect(()=>{const v=video.current!;if(active)v.play().catch(()=>{});else v.pause()},[active,near])
 const liked=p.mine.length>0
 async function like(){
  await run(liked?db.from('likes').delete().match({post_id:p.id,user_id:me.id}):db.from('likes').insert({post_id:p.id}))
  await reload()
 }
 const load=async()=>{const r=await run(db.from('comments').select('*,author:profiles!user_id(username)').eq('post_id',p.id).order('created_at'));setList(r.data??[])}
 async function share(){
  const url=`${location.origin}/#/post/${p.id}`
  try{await navigator.clipboard.writeText(url);toast('Link copied')}catch{toast(url)}
 }
 return <section ref={box} className="relative h-full snap-start snap-always bg-black rounded-2xl overflow-hidden">
  <video ref={video} src={near?mediaUrl(p.media_path):undefined} loop playsInline muted={muted} preload="metadata" className="w-full h-full object-contain"
   onClick={e=>{const v=e.currentTarget;if(v.paused)v.play();else v.pause()}}/>
  <div className="absolute right-3 bottom-24 flex flex-col items-center gap-5 text-sm">
   <button aria-label="Like" onClick={like}><Heart size={30} className={liked?'fill-pink-500 text-pink-500':''}/>{p.likes[0].count}</button>
   <button aria-label="Comments" onClick={load}><MessageCircle size={30}/>{p.comments[0].count}</button>
   <button aria-label="Share" onClick={share}><Send size={28}/></button>
   <button aria-label={muted?'Unmute':'Mute'} onClick={()=>setMuted(!muted)}>{muted?<VolumeX size={28}/>:<Volume2 size={28}/>}</button>
  </div>
  <div className="absolute left-3 right-16 bottom-4 space-y-2 [text-shadow:0_1px_4px_#000]">
   <div className="flex items-center gap-2"><Link to={`/u/${p.author.username}`} className="flex items-center gap-2 font-semibold"><Avatar p={p.author} size={36}/>{p.author.username}</Link><Follow me={me.id} id={p.user_id}/></div>
   <p className="text-sm line-clamp-3">{p.caption}</p></div>
  {list&&<div className="absolute inset-x-0 bottom-0 h-3/5 card flex flex-col gap-2 text-sm">
   <button aria-label="Close comments" className="self-end" onClick={()=>setList(null)}><X/></button>
   <div className="flex-1 overflow-y-auto space-y-2">{list.length===0&&<p>No comments yet.</p>}{list.map(c=><p key={c.id}><b>{c.author.username}</b> {c.body}</p>)}</div>
   <form className="flex gap-2" onSubmit={async e=>{
    e.preventDefault();if(!body.trim())return
    if(!(await run(db.from('comments').insert({post_id:p.id,body:body.trim()}))).error){setBody('');load();reload()}
   }}><input aria-label="Comment" maxLength={1000} className="field" value={body} onChange={e=>setBody(e.target.value)}/><button className="btn">Post</button></form>
  </div>}
 </section>
}

export default function Reels({me,Follow}:{me:Profile;Follow:F}){
 const [items,setItems]=useState<any[]|null>(null),[muted,setMuted]=useState(true),[upload,setUpload]=useState(false),[limit,setLimit]=useState(10)
 async function load(){
  const r=await run(db.from('posts').select('*,author:profiles!user_id(*),likes(count),comments(count),mine:likes(user_id)')
   .eq('media_type','video').eq('mine.user_id',me.id).order('created_at',{ascending:false}).limit(limit))
  setItems(r.data??[])
 }
 useEffect(()=>{load()},[limit])
 return <div className="max-w-[420px] mx-auto space-y-2">
  <button className="btn flex gap-2" onClick={()=>setUpload(!upload)}><Plus size={18}/>{upload?'Close':'Upload a video'}</button>
  {upload&&<Composer me={me} done={()=>{setUpload(false);load()}}/>}
  {!items?<p className="card animate-pulse">Loading reels…</p>:items.length===0?<p className="card">No reels yet. Upload the first one.</p>:
  <div className="h-[calc(100dvh-140px)] overflow-y-auto snap-y snap-mandatory">
   {items.map(p=><Reel key={p.id} p={p} me={me} Follow={Follow} muted={muted} setMuted={setMuted} reload={load}/>)}
   {items.length===limit&&<button className="btn w-full" onClick={()=>setLimit(limit+10)}>Load more</button>}
  </div>}
 </div>
}
