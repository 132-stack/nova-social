import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {HashRouter,Routes,Route,NavLink,Link,useParams} from 'react-router-dom'
import {Home,User,LogOut,Search,Sparkle,Clapperboard,Send,Bookmark,Compass,Bell,Cog} from 'lucide-react'
import {db,run,toast,mediaUrl,Avatar,Profile} from './lib'
import Feed,{Composer} from './Feed'
import './index.css'
import Reels from './Reels'
import Chat from './Chat'
import {Explore,Notifications,Settings,report,block} from './Social'

function Follow({me,id,done}:{me:string;id:string;done?:()=>void}){
 const [on,setOn]=useState<string|null>(null)
 const match={follower_id:me,following_id:id}
 useEffect(()=>{run(db.from('follows').select('*').match(match)).then(r=>setOn(!r.data?.length?'':r.data[0].accepted?'Unfollow':'Requested'))},[id])
 if(id===me)return null
 return <button className={`btn ml-auto ${on?'ghost':''}`} disabled={on===null} onClick={async()=>{
  const r=on?await run(db.from('follows').delete().match(match)):await run(db.from('follows').insert(match).select().single())
  if(!r.error){setOn(on?'':(r.data as any).accepted?'Unfollow':'Requested');done?.()}
 }}>{on||'Follow'}</button>
}
const Row=({p,me}:{p:Profile;me:string})=><div className="flex items-center gap-3 py-2">
 <Link to={`/u/${p.username}`} className="flex items-center gap-3 min-w-0"><Avatar p={p}/><span className="truncate text-sm">{p.username}</span></Link><Follow me={me} id={p.id}/></div>

function People({me}:{me:string}){
 const [q,setQ]=useState(''),[list,setList]=useState<Profile[]>([])
 useEffect(()=>{
  let live=true
  const s=q.toLowerCase().replace(/[^a-z0-9_.]/g,'')
  let query=db.from('profiles').select('*').neq('id',me).limit(5)
  if(s)query=query.ilike('username',`%${s}%`)
  run(query).then(r=>live&&setList(r.data??[]))
  return ()=>{live=false}
 },[q,me])
 return <section className="card">
  <label className="field flex gap-2 items-center"><Search size={18}/><input aria-label="Search users" className="bg-transparent outline-none w-full" placeholder="Search usernames" value={q} onChange={e=>setQ(e.target.value)}/></label>
  <h2 className="font-semibold mt-4">{q?'Results':'People to follow'}</h2>
  {list.length===0&&<p className="text-sm opacity-60 py-2">No users found.</p>}
  {list.map(p=><Row key={p.id} p={p} me={me}/>)}
 </section>
}

function Edit({me,done}:{me:Profile;done:()=>void}){
 const [f,setF]=useState({username:me.onboarded?me.username:'',display_name:me.display_name,bio:me.bio})
 return <form className="card space-y-3" onSubmit={async e=>{
  e.preventDefault()
  const r=await db.from('profiles').update({...f,onboarded:true}).eq('id',me.id)
  if(r.error)return toast(r.error.code==='23505'?'That username is taken':r.error.message)
  toast('Profile saved');done()
 }}>
  <label className="block">Profile picture
   <input type="file" accept="image/jpeg,image/png,image/webp" className="field" onChange={async e=>{
    const file=e.target.files?.[0]
    if(!file)return
    const path=`${me.id}/avatar-${Date.now()}`
    if((await run(db.storage.from('media').upload(path,file))).error)return
    if((await run(db.from('profiles').update({avatar_url:mediaUrl(path)}).eq('id',me.id))).error)return
    location.reload()
   }}/>
  </label>
  <label className="block">Username<input required pattern="[a-z0-9_.]{3,24}" title="3–24 characters: a–z, 0–9, _ or ." className="field" value={f.username} onChange={e=>setF({...f,username:e.target.value})}/></label>
  <label className="block">Display name<input required maxLength={50} className="field" value={f.display_name} onChange={e=>setF({...f,display_name:e.target.value})}/></label>
  <label className="block">Bio<textarea maxLength={160} className="field" value={f.bio} onChange={e=>setF({...f,bio:e.target.value})}/></label>
  <button className="btn">Save profile</button></form>
}

function ProfilePage({me,refresh}:{me:Profile;refresh:()=>void}){
 const {name}=useParams()
 const [p,setP]=useState<Profile|null>(),[n,setN]=useState([0,0,0]),[edit,setEdit]=useState(false),[list,setList]=useState<{title:string;users:Profile[]}>()
 async function load(){
  const {data}=await run(db.from('profiles').select('*').eq('username',name!).maybeSingle())
  setP(data)
  if(!data)return
  const count=(t:string,c:string)=>run(db.from(t).select('*',{count:'exact',head:true}).eq(c,data.id).match(t==='follows'?{accepted:true}:{})).then(r=>r.count??0)
  setN(await Promise.all([count('posts','user_id'),count('follows','following_id'),count('follows','follower_id')]))
 }
 async function show(title:'Followers'|'Following'){
  const [want,by]=title==='Followers'?['follower_id','following_id']:['following_id','follower_id']
  const r=await run(db.from('follows').select(`u:profiles!${want}(*)`).eq(by,p!.id).eq('accepted',true))
  setList({title,users:(r.data??[]).map((x:any)=>x.u)})
 }
 useEffect(()=>{setList(undefined);setEdit(false);load()},[name])
 if(p===undefined)return <p className="card">Loading profile…</p>
 if(!p)return <p className="card">That user doesn’t exist.</p>
 return <div className="space-y-4"><section className="card space-y-3">
   <div className="flex items-center gap-4"><Avatar p={p} size={80}/><div><h1 className="text-xl font-bold">{p.display_name}</h1><p className="opacity-60">@{p.username}</p></div>
    {p.id===me.id?<button className="btn ml-auto" onClick={()=>setEdit(!edit)}>{edit?'Cancel':'Edit profile'}</button>:<div className="ml-auto flex gap-2"><Link className="btn ghost" to={`/chat/${p.username}`}>Message</Link><Follow key={p.id} me={me.id} id={p.id} done={load}/></div>}</div>
   <p>{p.bio}</p>
   {p.id!==me.id&&<div className="flex gap-4 text-xs opacity-60"><button onClick={()=>report(p.id,null)}>Report</button><button onClick={()=>block(p.id)}>Block</button></div>}
   <div className="flex gap-6"><span><b>{n[0]}</b> posts</span><button onClick={()=>show('Followers')}><b>{n[1]}</b> followers</button><button onClick={()=>show('Following')}><b>{n[2]}</b> following</button></div>
  </section>
  {edit&&<Edit me={me} done={()=>{setEdit(false);refresh();location.hash=`#/profile-saved`}}/>}
  {list&&<section className="card"><button className="float-right underline" onClick={()=>setList(undefined)}>Close</button><h2>{list.title}</h2>{list.users.length===0&&<p className="opacity-60">Nobody yet.</p>}{list.users.map(u=><Row key={u.id} p={u} me={me.id}/>)}</section>}
  <Feed me={me} author={p.id} changed={load}/>
 </div>
}

function PostPage({me}:{me:Profile}){const {id}=useParams();return <Feed me={me} postId={id}/>}

function Login(){
 const [name,setName]=useState(''),[password,setPassword]=useState(''),[isNew,setNew]=useState(false),[busy,setBusy]=useState(false)
 return <form className="space-y-3 text-left" onSubmit={async e=>{
  e.preventDefault();setBusy(true)
  const username=name.trim().toLowerCase()
  const login={email:`yourspare+${username}@gmail.com`,password}
  if(isNew){
   const r=await db.auth.signUp({...login,options:{data:{full_name:username}}})
   if(r.error)toast(r.error.code==='user_already_exists'?'That username is taken':r.error.message)
   else if(!r.data.session)toast('Turn off Confirm email in Supabase')
   else{
    const u=await db.from('profiles').update({username,onboarded:true}).eq('id',r.data.session.user.id)
    if(!u.error)return location.reload()
   }
  }else{
   const r=await db.auth.signInWithPassword(login)
   if(r.error)toast(r.error.code==='invalid_credentials'?'Wrong username or password':r.error.message)
  }
  setBusy(false)
 }}>
  <input required pattern="[A-Za-z0-9_]{3,24}" title="3–24 letters, numbers or _" autoComplete="username" aria-label="Username" placeholder="Username" className="field" value={name} onChange={e=>setName(e.target.value)}/>
  <input type="password" required minLength={8} autoComplete={isNew?'new-password':'current-password'} aria-label="Password" placeholder="Password" className="field" value={password} onChange={e=>setPassword(e.target.value)}/>
  <button className="btn w-full" disabled={busy}>{isNew?'Create account':'Log in'}</button>
  <button type="button" className="text-sm underline w-full" onClick={()=>setNew(!isNew)}>{isNew?'I already have an account':'Create a new account'}</button>
 </form>
}

function App(){
 const [uid,setUid]=useState<string|null>(),[me,setMe]=useState<Profile>(),[msg,setMsg]=useState(''),[v,setV]=useState(0),[unread,setUnread]=useState(0)
 const refresh=()=>uid&&run(db.from('profiles').select('*').eq('id',uid).single()).then(r=>r.data&&setMe(r.data))
 useEffect(()=>{
  const {data}=db.auth.onAuthStateChange((_,s)=>setUid(s?.user.id??null))
  let timer=0
  const t=(e:Event)=>{setMsg((e as CustomEvent).detail);clearTimeout(timer);timer=window.setTimeout(()=>setMsg(''),4000)}
  addEventListener('toast',t)
  return ()=>{data.subscription.unsubscribe();removeEventListener('toast',t)}
 },[])
 useEffect(()=>{setMe(undefined);refresh()},[uid])
 useEffect(()=>{
  if(!uid)return
  const count=()=>db.from('notifications').select('*',{count:'exact',head:true}).eq('read',false).then(r=>setUnread(r.count??0))
  count()
  const ch=db.channel('notes').on('postgres_changes',{event:'*',schema:'public',table:'notifications'},count).subscribe()
  return ()=>{db.removeChannel(ch)}
 },[uid])
 const note=msg&&<div role="status" className="fixed bottom-20 right-4 card z-20">{msg}</div>
 if(uid===null)return <main className="min-h-screen grid place-items-center p-4"><div className="card text-center space-y-4 p-10"><Sparkle className="mx-auto text-[#8b35ff]" size={48}/><h1 className="text-3xl font-bold">NovaSocial</h1><p>Create. Share. Connect.</p>
  <Login/></div>{note}</main>
 if(!me)return <main className="p-8">Loading NovaSocial…{note}</main>
 if(!me.onboarded)return <main className="max-w-md mx-auto p-4 space-y-4"><h1 className="text-2xl font-bold">Choose your username</h1><Edit me={me} done={refresh}/>{note}</main>
 const nav=({isActive}:{isActive:boolean})=>`flex items-center gap-3 p-3 max-md:text-[0px] rounded-xl hover:bg-[#1b1533] ${isActive?'bg-[#8b35ff]!':''}`
 return <HashRouter><div className="max-w-7xl mx-auto grid gap-5 p-3 pb-20 md:grid-cols-[210px_1fr] xl:grid-cols-[230px_1fr_310px]">
  <nav className="fixed bottom-0 inset-x-0 z-10 bg-[#080711] flex justify-around overflow-x-auto p-2 md:sticky md:top-3 md:flex-col md:justify-start md:gap-2 md:h-[calc(100vh-24px)]">
   <b className="hidden md:flex gap-2 text-2xl p-3"><Sparkle className="text-[#8b35ff]"/>Nova<span className="text-[#8b35ff]">Social</span></b>
   <NavLink to="/" end className={nav}><Home/>Home</NavLink>
   <NavLink to="/reels" className={nav}><Clapperboard/>Reels</NavLink>
   <NavLink to="/chat" className={nav}><Send/>Chat</NavLink>
   <NavLink to="/explore" className={nav}><Compass/>Explore</NavLink>
   <NavLink to="/alerts" className={nav}><Bell/>Alerts{unread>0&&<span className="rounded-full bg-red-500 text-xs px-1.5">{unread}</span>}</NavLink>
   <NavLink to="/settings" className={nav}><Cog/>Settings</NavLink>
   <NavLink to="/saved" className={nav}><Bookmark/>Saved</NavLink>
   <NavLink to={`/u/${me.username}`} className={nav}><User/>Profile</NavLink>
   <button className="flex gap-3 p-3 md:mt-auto" onClick={()=>run(db.auth.signOut())}><LogOut/>Log out</button></nav>
  <main className="min-w-0 space-y-4"><Routes>
   <Route path="/" element={<><div className="xl:hidden"><People me={me.id}/></div><Composer me={me} done={()=>setV(v+1)}/><Feed me={me} version={v}/></>}/>
   <Route path="/reels" element={<Reels me={me} Follow={Follow}/>}/>
   <Route path="/chat/:name?" element={<Chat me={me}/>}/>
   <Route path="/saved" element={<Feed key="saved" me={me} saved/>}/>
   <Route path="/explore" element={<Explore people={<People me={me.id}/>}/>}/>
   <Route path="/alerts" element={<Notifications me={me}/>}/>
   <Route path="/settings" element={<Settings me={me} refresh={refresh}/>}/>
   <Route path="/u/:name" element={<ProfilePage me={me} refresh={refresh}/>}/>
   <Route path="/post/:id" element={<PostPage me={me}/>}/>
   <Route path="*" element={<p className="card">Saved. <Link className="underline" to="/">Back to home</Link></p>}/>
  </Routes></main>
  <aside className="hidden xl:block sticky top-3 self-start"><People me={me.id}/></aside>
 </div>{note}</HashRouter>
}
createRoot(document.getElementById('root')!).render(<App/>)
