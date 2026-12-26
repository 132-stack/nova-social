import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {db,run,upload,mediaUrl,Avatar,Profile} from './lib'

export default function Comments({postId,me,changed}:{postId:string;me:Profile;changed:()=>void}){
 const [list,setList]=useState<any[]|null>(null),[body,setBody]=useState(''),[gif,setGif]=useState<File|null>(null),[to,setTo]=useState<any>(null),[busy,setBusy]=useState(false)
 const load=async()=>setList((await run(db.from('comments').select('*,author:profiles!user_id(*)').eq('post_id',postId).order('created_at'))).data??[])
 useEffect(()=>{load()},[postId])
 async function send(e:React.FormEvent){
  e.preventDefault();setBusy(true)
  const gif_path=gif?await upload(me.id,gif):null
  if(!gif||gif_path){
   const r=await run(db.from('comments').insert({post_id:postId,body:body.trim(),gif_path,parent_id:to?.id??null}))
   if(!r.error){setBody('');setGif(null);setTo(null);await load();changed()}
  }
  setBusy(false)
 }
 const tree=(parent:string|null,depth:number)=>list!.filter(c=>c.parent_id===parent).map(c=><div key={c.id} className={depth&&depth<4?'ml-5 border-l border-[#2a2147] pl-3':''}>
  <div className="flex gap-2 py-1"><Avatar p={c.author} size={28}/><div className="min-w-0">
   <p className="break-words"><Link to={`/u/${c.author.username}`} className="font-semibold">{c.author.username}</Link> {c.body}</p>
   {c.gif_path&&<img src={mediaUrl(c.gif_path)} alt="GIF" loading="lazy" className="max-h-40 rounded-lg"/>}
   <button type="button" className="text-xs opacity-60" onClick={()=>setTo(c)}>Reply</button></div></div>
  {tree(c.id,depth+1)}</div>)
 return <div className="space-y-2 text-sm">
  {!list?<p className="animate-pulse">Loading…</p>:list.length?tree(null,0):<p className="opacity-60">No comments yet.</p>}
  {to&&<p>Replying to {to.author.username} <button className="underline" onClick={()=>setTo(null)}>Cancel</button></p>}
  <form onSubmit={send} className="flex gap-2 items-center"><input className="field min-w-0" aria-label="Comment" placeholder="Add a comment" maxLength={1000} value={body} onChange={e=>setBody(e.target.value)}/>
   <label className="btn ghost">{gif?'GIF ✓':'GIF'}<input type="file" hidden accept="image/gif" onChange={e=>{setGif(e.target.files?.[0]??null);e.target.value=''}}/></label>
   <button className="btn" disabled={busy||(!body.trim()&&!gif)}>Post</button></form>
 </div>
}
