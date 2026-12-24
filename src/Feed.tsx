import {useCallback,useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {Heart,MessageCircle,Send,Bookmark,Trash2,BadgeCheck,ImagePlus} from 'lucide-react'
import {db,run,toast,mediaUrl,Avatar,Profile} from './lib'
type Post={id:string;user_id:string;caption:string;media_path:string|null;media_type:string|null;created_at:string;
 author:Profile;likes:{count:number}[];comments:{count:number}[];mine:unknown[];saved:unknown[]}

export function Composer({me,done}:{me:Profile;done:()=>void}){
 const [text,setText]=useState(''),[file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false)
 async function publish(){
  setBusy(true)
  let path:string|null=null
  if(file){
   path=`${me.id}/${crypto.randomUUID()}.${file.name.split('.').pop()}`
   if((await run(db.storage.from('media').upload(path,file))).error)return setBusy(false)
  }
  const {error}=await run(db.from('posts').insert({caption:text.trim(),media_path:path,media_type:file?file.type.split('/')[0]:null}))
  if(!error){setText('');setFile(null);toast('Published');done()}
  else if(path)await db.storage.from('media').remove([path])
  setBusy(false)
 }
 return <div className="card space-y-3">
  <textarea className="field" aria-label="Caption" maxLength={2200} placeholder="What’s on your mind?" value={text} onChange={e=>setText(e.target.value)}/>
  <div className="flex items-center gap-3">
   <label className="flex gap-2 text-sm cursor-pointer min-w-0"><ImagePlus size={20}/><span className="truncate">{file?.name??'Photo or video'}</span>
    <input type="file" hidden accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onChange={e=>{setFile(e.target.files?.[0]??null);e.target.value=''}}/></label>
   {file&&<button className="text-sm underline" onClick={()=>setFile(null)}>Remove</button>}
   <button className="btn ml-auto" disabled={busy||(!text.trim()&&!file)} onClick={publish}>{busy?'Publishing…':'Publish'}</button>
  </div></div>
}

const Mentions=({text}:{text:string})=><>{text.split(/(@[a-z0-9_.]{2,23}[a-z0-9_])/gi).map((t,i)=>
 i%2?<Link key={i} to={`/u/${t.slice(1).toLowerCase()}`} className="text-[#b98cff] font-semibold">{t}</Link>:t)}</>

function Card({p,me,reload}:{p:Post;me:Profile;reload:()=>void}){
 const [open,setOpen]=useState(false),[list,setList]=useState<any[]>([]),[body,setBody]=useState(''),[busy,setBusy]=useState(false)
 const comments=async()=>{const r=await run(db.from('comments').select('*,author:profiles!user_id(*)').eq('post_id',p.id).order('created_at'));setList(r.data??[])}
 async function toggle(table:'likes'|'bookmarks',on:boolean){
  setBusy(true)
  await run(on?db.from(table).delete().match({post_id:p.id,user_id:me.id}):db.from(table).insert({post_id:p.id}))
  await reload();setBusy(false)
 }
 async function share(){
  const url=`${location.origin}/#/post/${p.id}`
  try{await navigator.clipboard.writeText(url);toast('Link copied')}catch{toast(url)}
 }
 async function remove(){
  if(!confirm('Delete this post?'))return
  if((await run(db.from('posts').delete().eq('id',p.id))).error)return
  if(p.media_path)await run(db.storage.from('media').remove([p.media_path]))
  toast('Post deleted');reload()
 }
 async function comment(e:React.FormEvent){
  e.preventDefault();if(!body.trim())return
  if(!(await run(db.from('comments').insert({post_id:p.id,body:body.trim()}))).error){setBody('');comments();reload()}
 }
 const liked=p.mine.length>0,saved=p.saved.length>0
 return <article className="card space-y-3">
  <header className="flex items-center gap-3"><Link to={`/u/${p.author.username}`}><Avatar p={p.author}/></Link>
   <div><Link to={`/u/${p.author.username}`} className="font-semibold flex gap-1">{p.author.username}{p.author.verified&&<BadgeCheck size={18} className="text-sky-400"/>}</Link>
    <time className="text-xs opacity-60">{new Date(p.created_at).toLocaleString()}</time></div>
   {p.user_id===me.id&&<button aria-label="Delete post" className="ml-auto" onClick={remove}><Trash2 size={18}/></button>}</header>
  <p className="whitespace-pre-wrap break-words"><Mentions text={p.caption}/></p>
  {p.media_path&&(p.media_type==='video'
   ?<video controls preload="metadata" playsInline className="w-full max-h-[70vh] rounded-xl bg-black" src={mediaUrl(p.media_path)}/>
   :<img loading="lazy" alt={p.caption||'Post image'} className="w-full rounded-xl" src={mediaUrl(p.media_path)}/>)}
  <div className="flex gap-6 items-center">
   <button aria-label="Like" aria-pressed={liked} disabled={busy} className="flex gap-2" onClick={()=>toggle('likes',liked)}><Heart className={liked?'fill-pink-500 text-pink-500':''}/>{p.likes[0].count}</button>
   <button aria-label="Comments" className="flex gap-2" onClick={()=>{setOpen(!open);if(!open)comments()}}><MessageCircle/>{p.comments[0].count}</button>
   <button aria-label="Share" onClick={share}><Send/></button>
   <button aria-label="Bookmark" aria-pressed={saved} disabled={busy} className="ml-auto" onClick={()=>toggle('bookmarks',saved)}><Bookmark className={saved?'fill-[#8b35ff] text-[#8b35ff]':''}/></button>
  </div>
  {open&&<div className="space-y-2 text-sm">
   {list.length===0&&<p className="opacity-60">No comments yet.</p>}
   {list.map(c=><p key={c.id}><b>{c.author.username}</b> <Mentions text={c.body}/></p>)}
   <form onSubmit={comment} className="flex gap-2"><input className="field" aria-label="Comment" maxLength={1000} value={body} onChange={e=>setBody(e.target.value)}/><button className="btn">Post</button></form>
  </div>}
 </article>
}

export default function Feed({me,author,postId,version=0,changed}:{me:Profile;author?:string;postId?:string;version?:number;changed?:()=>void}){
 const [posts,setPosts]=useState<Post[]|null>(null),[limit,setLimit]=useState(10)
 const load=useCallback(async()=>{
  let q=db.from('posts').select('*,author:profiles!user_id(*),likes(count),comments(count),mine:likes(user_id),saved:bookmarks(user_id)')
   .eq('mine.user_id',me.id).order('created_at',{ascending:false}).limit(limit)
  if(author)q=q.eq('user_id',author)
  if(postId)q=q.eq('id',postId)
  const r=await run(q);setPosts((r.data??[]) as any)
 },[me.id,author,postId,limit])
 useEffect(()=>{load()},[load,version])
 if(!posts)return <p className="card animate-pulse">Loading posts…</p>
 return <div className="space-y-4">
  {posts.length===0&&<p className="card">No posts to show yet.</p>}
  {posts.map(p=><Card key={p.id} p={p} me={me} reload={async()=>{await load();changed?.()}}/>)}
  {posts.length===limit&&<button className="btn ghost w-full" onClick={()=>setLimit(limit+10)}>Load more</button>}
 </div>
}
