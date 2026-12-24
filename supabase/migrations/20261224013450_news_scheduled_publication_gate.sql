-- Public readers see a scheduled article only at its Rome-local scheduled instant
-- (stored as timestamptz). The existing separate authenticated administrator policy is unchanged.
alter policy "Lettura notizie pubblicate" on public.news_articles
using (published = true and (published_at is null or published_at <= statement_timestamp()));
