create table profiles(id uuid primary key references auth.users on delete cascade,
 username text unique not null check(username ~ '^[a-z0-9_.]{3,24}$'),
 display_name text not null check(length(display_name)<=50), bio text not null default '' check(length(bio)<=160),
 avatar_url text, verified boolean not null default false, onboarded boolean not null default false);
create table posts(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references profiles on delete cascade,
 caption text not null default '' check(length(caption)<=2200), media_path text, media_type text check(media_type in('image','video')),
 created_at timestamptz not null default now(), check(caption<>'' or media_path is not null));
create table comments(id uuid primary key default gen_random_uuid(), post_id uuid not null references posts on delete cascade,
 user_id uuid not null default auth.uid() references profiles on delete cascade,
 body text not null check(length(body) between 1 and 1000), created_at timestamptz not null default now());
create table likes(post_id uuid references posts on delete cascade, user_id uuid default auth.uid() references profiles on delete cascade, primary key(post_id,user_id));
create table bookmarks(like likes including all);
alter table bookmarks add foreign key(post_id) references posts on delete cascade, add foreign key(user_id) references profiles on delete cascade;
create table follows(follower_id uuid default auth.uid() references profiles on delete cascade, following_id uuid references profiles on delete cascade,
 primary key(follower_id,following_id), check(follower_id<>following_id));

create function new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into profiles(id,username,display_name,avatar_url) values(new.id,'user_'||substr(replace(new.id::text,'-',''),1,12),
  left(coalesce(new.raw_user_meta_data->>'full_name','New user'),50), new.raw_user_meta_data->>'avatar_url');
 return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

do $$ declare t text; begin
 foreach t in array array['profiles','posts','comments','likes','bookmarks','follows'] loop
  execute format('alter table %I enable row level security',t);
 end loop;
 foreach t in array array['profiles','posts','comments','likes','follows'] loop
  execute format('create policy r on %I for select to authenticated using(true)',t);
 end loop;
 foreach t in array array['posts','comments','likes','bookmarks'] loop
  execute format('create policy i on %I for insert to authenticated with check(user_id=auth.uid())',t);
  execute format('create policy d on %I for delete to authenticated using(user_id=auth.uid())',t);
 end loop;
end $$;
create policy r on bookmarks for select to authenticated using(user_id=auth.uid());
create policy u on profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
revoke update on profiles from authenticated, anon;
grant update(username,display_name,bio,onboarded) on profiles to authenticated;
create policy i on follows for insert to authenticated with check(follower_id=auth.uid());
create policy d on follows for delete to authenticated using(follower_id=auth.uid());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('media','media',true,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm']);
create policy media_add on storage.objects for insert to authenticated with check(bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
create policy media_read on storage.objects for select to authenticated using(bucket_id='media' and owner_id=auth.uid()::text);
create policy media_del on storage.objects for delete to authenticated using(bucket_id='media' and owner_id=auth.uid()::text);
