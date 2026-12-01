alter table public.rs32_support_threads
 add column if not exists customer_typing_at timestamptz,
 add column if not exists admin_typing_at timestamptz;

alter table public.rs32_support_messages
 add column if not exists media_path text,
 add column if not exists media_type text check (media_type in ('image','audio'));

create table if not exists public.rs33_support_templates (
 id uuid primary key default gen_random_uuid(),
 title text not null check (char_length(title) between 1 and 50),
 body text not null check (char_length(body) between 1 and 1000),
 sort_order integer not null default 0,
 created_at timestamptz not null default now()
);
alter table public.rs33_support_templates enable row level security;
revoke all on public.rs33_support_templates from public, anon, authenticated;
grant select, insert, update, delete on public.rs33_support_templates to service_role;
insert into public.rs33_support_templates(title,body,sort_order)
select v.title,v.body,v.sort_order from (values
 ('Bienvenida','Hola, gracias por escribir a Refills Shop. Cuéntame en qué puedo ayudarte.',1),
 ('Revisando','Estoy revisando tu caso y te responderé por aquí en cuanto tenga una actualización.',2),
 ('Horario','Nuestro horario de atención manual es de 10:00 a 22:00, hora de Cuba. Puedes dejar tu consulta aquí.',3)
) as v(title,body,sort_order)
where not exists (select 1 from public.rs33_support_templates);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('rs33-support','rs33-support',false,3145728,array['image/jpeg','image/png','image/webp','audio/webm','audio/ogg','audio/mp4'])
on conflict (id) do update set public=false,file_size_limit=3145728,
allowed_mime_types=excluded.allowed_mime_types;
