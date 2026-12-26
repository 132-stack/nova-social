import {createClient} from '@supabase/supabase-js'
export const db=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY)
export type Profile={id:string;username:string;display_name:string;bio:string;avatar_url:string|null;verified:boolean;onboarded:boolean;private?:boolean}
export const toast=(m:string)=>window.dispatchEvent(new CustomEvent('toast',{detail:m}))
export async function run<T extends {error:{message:string}|null}>(q:PromiseLike<T>){const r=await q;if(r.error)toast(r.error.message);return r}
export const mediaUrl=(p:string)=>db.storage.from('media').getPublicUrl(p).data.publicUrl
export const Avatar=({p,size=40}:{p:Profile;size?:number})=>p.avatar_url
 ?<img src={p.avatar_url} referrerPolicy="no-referrer" alt="" style={{width:size,height:size}} className="rounded-full ring-2 ring-[#8b35ff] object-cover"/>
 :<span style={{width:size,height:size}} className="rounded-full bg-[#8b35ff] grid place-items-center font-bold shrink-0">{p.username[0].toUpperCase()}</span>
export async function upload(uid:string,file:File){
 const path=`${uid}/${crypto.randomUUID()}.${file.name.split('.').pop()}`
 const contentType=file.type==='video/quicktime'||!file.type?'video/mp4':file.type
 return (await run(db.storage.from('media').upload(path,file,{contentType}))).error?null:path
}
