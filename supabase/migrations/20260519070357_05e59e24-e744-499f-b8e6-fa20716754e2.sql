
insert into storage.buckets (id, name, public)
values ('app-assets', 'app-assets', true)
on conflict (id) do nothing;

create policy "app-assets public read"
on storage.objects for select
using (bucket_id = 'app-assets');

create policy "app-assets admin write"
on storage.objects for insert to authenticated
with check (bucket_id = 'app-assets' and public.has_role(auth.uid(), 'admin'));

create policy "app-assets admin update"
on storage.objects for update to authenticated
using (bucket_id = 'app-assets' and public.has_role(auth.uid(), 'admin'));

create policy "app-assets admin delete"
on storage.objects for delete to authenticated
using (bucket_id = 'app-assets' and public.has_role(auth.uid(), 'admin'));

insert into public.settings (key, value)
values ('branding', '{"app_icon_url": null, "app_name": "Skyline"}'::jsonb)
on conflict (key) do nothing;

insert into public.settings (key, value)
values ('intro_slides', '[]'::jsonb)
on conflict (key) do nothing;
