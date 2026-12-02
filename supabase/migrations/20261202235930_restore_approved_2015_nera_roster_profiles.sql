-- Restore the two 2015 Nera profiles explicitly approved in the prior publication batch.
insert into vu_website_internal.roster_player_approvals(player_id)
select a.player_id from public.vu_roster_photo_approvals a
join public.players p on p.id=a.player_id
join vu_website_internal.rosters r on r.category_id=p.category_id
where a.player_id in ('26f2f9f3-6919-49ea-9bdc-c4aa831dbb5e'::uuid,'2354fa83-37dd-433e-82a0-f52accbda903'::uuid) and r.slug='2015-nera' and p.active is true
on conflict do nothing;
