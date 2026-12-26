import {useEffect,useState,ReactNode} from 'react'
import {Link} from 'react-router-dom'
import {db,run,toast,mediaUrl,Avatar,Profile} from './lib'

export async function report(user_id:string,post_id:string|null){
 const reason=prompt('Why are you reporting this?')?.trim()
 if(reason&&!(await run(db.from('reports').insert({user_id,post_id,reason:reason.slice(0,500)}))).error)toast('Report sent')
}
export async function block(id:string){
 if(!confirm('Block this user? Follows between you will be removed.'))return
 if(!(await run(db.from('blocks').insert({blocked:id}))).error){location.hash='#/';location.reload()}
}

const words:Record<string,string>={like:'liked your post',comment:'commented on your post',reply:'replied to you',mention:'mentioned you',follow:'followed you',request:'asked to follow you',message:'sent you a message'}
export function Notifications({me}:{me:Profile}){
 const [list,setList]=useState<any[]|null>(null),[reqs,setReqs]=useState<any[]>([])
 async function load(){
  setList((await run(db.from('notifications').select('*,who:profiles!actor(*)').order('created_at',{ascending:false}).limit(50))).data??[])
  setReqs((await run(db.from('follows').select('who:profiles!follower_id(*)').eq('following_id',me.id).eq('accepted',false))).data??[])
  await run(db.from('notifications').update({read:true}).eq('read',false))
 }
 useEffect(()=>{load()},[])
 async function answer(id:string,ok:boolean){
  const m={follower_id:id,following_id:me.id}
  await run(ok?db.from('follows').update({accepted:true}).match(m):db.from('follows').delete().match(m));load()
 }
 return <section className="card space-y-3"><h1 className="font-bold text-lg">Notifications</h1>
  {reqs.map(({who})=><div key={who.id} className="flex items-center gap-2"><Avatar p={who}/><span className="mr-auto">{who.username} wants to follow you</span><button className="btn" onClick={()=>answer(who.id,true)}>Accept</button><button className="btn ghost" onClick={()=>answer(who.id,false)}>Decline</button></div>)}
  {!list?<p>Loading…</p>:!list.length&&<p className="opacity-60">Nothing yet.</p>}
  {list?.map(n=><Link key={n.id} to={n.post_id?`/post/${n.post_id}`:n.type==='message'?`/chat/${n.who.username}`:`/u/${n.who.username}`} className={`flex items-center gap-3 p-2 rounded-xl ${n.read?'':'bg-[#8b35ff33]'}`}><Avatar p={n.who} size={32}/><span><b>{n.who.username}</b> {words[n.type]}</span></Link>)}
 </section>
}

export function Explore({people}:{people:ReactNode}){
 const [posts,setPosts]=useState<any[]|null>(null),[tag,setTag]=useState('')
 useEffect(()=>{run(db.from('posts').select('*,author:profiles!user_id(username),likes(count),comments(count)').order('created_at',{ascending:false}).limit(200)).then(r=>setPosts(r.data??[]))},[])
 if(!posts)return <p className="card">Loading…</p>
 const tags=new Map<string,number>()
 posts.forEach(p=>new Set<string>(p.caption.toLowerCase().match(/#\w+/g)??[]).forEach(t=>tags.set(t,(tags.get(t)??0)+1)))
 const score=(p:any)=>p.likes[0].count+p.comments[0].count
 const shown=posts.filter(p=>!tag||p.caption.toLowerCase().match(/#\w+/g)?.includes(tag)).sort((a,b)=>score(b)-score(a)).slice(0,18)
 return <div className="space-y-4">{people}
  <section className="card flex flex-wrap gap-2">{!tags.size&&<p className="opacity-60">No hashtags yet.</p>}
   {[...tags].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([t,n])=><button key={t} className={`btn ${tag===t?'':'ghost'}`} onClick={()=>setTag(tag===t?'':t)}>{t} · {n}</button>)}</section>
  <div className="grid grid-cols-3 gap-2">{shown.map(p=><Link key={p.id} to={`/post/${p.id}`} className="card p-0! overflow-hidden aspect-square grid place-items-center text-sm">
   {p.media_type==='image'?<img loading="lazy" src={mediaUrl(p.media_path)} alt={p.caption} className="w-full h-full object-cover"/>:p.media_type==='video'?<video muted preload="metadata" src={mediaUrl(p.media_path)} className="w-full h-full object-cover"/>:<span className="p-2 line-clamp-5">{p.caption}</span>}</Link>)}</div>
 </div>
}

export function Settings({me,refresh}:{me:Profile;refresh:()=>void}){
 const [pw,setPw]=useState(''),[blocked,setBlocked]=useState<any[]>([])
 const load=async()=>setBlocked((await run(db.from('blocks').select('who:profiles!blocked(*)'))).data??[])
 useEffect(()=>{load()},[])
 async function remove(){
  if(prompt(`Type ${me.username} to delete your account for good`)!==me.username)return
  const files=(await db.storage.from('media').list(me.id,{limit:1000})).data??[]
  if(files.length)await run(db.storage.from('media').remove(files.map(f=>`${me.id}/${f.name}`)))
  if(!(await run(db.rpc('delete_me'))).error){await db.auth.signOut({scope:'local'});location.reload()}
 }
 return <div className="space-y-4">
  <label className="card flex gap-3"><input type="checkbox" checked={!!me.private} onChange={async e=>{await run(db.from('profiles').update({private:e.target.checked}).eq('id',me.id));refresh()}}/>Private account: only followers you accept see your posts</label>
  <form className="card space-y-2" onSubmit={async e=>{e.preventDefault();if(!(await run(db.auth.updateUser({password:pw}))).error){setPw('');toast('Password changed')}}}>
   <input type="password" required minLength={8} autoComplete="new-password" aria-label="New password" placeholder="New password" className="field" value={pw} onChange={e=>setPw(e.target.value)}/><button className="btn">Change password</button></form>
  <section className="card space-y-2"><h2 className="font-semibold">Blocked users</h2>{!blocked.length&&<p className="opacity-60">None.</p>}
   {blocked.map(({who})=><div key={who.id} className="flex items-center justify-between">{who.username}<button className="btn ghost" onClick={async()=>{await run(db.from('blocks').delete().eq('blocked',who.id));load()}}>Unblock</button></div>)}</section>
  <button className="btn bg-red-600!" onClick={remove}>Delete account</button>
 </div>
}
