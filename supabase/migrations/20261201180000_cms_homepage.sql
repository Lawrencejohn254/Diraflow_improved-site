-- ============================================================================
-- CMS Phase 5: Homepage
--
-- REQUIRES Phase 2 (20261201090000) and Phase 4 (20261201150000, for cms_private.safe_url).
--
-- The database already had homepage tables from an earlier, unused design with eight generic sections
-- (intro, solutions, industries, featured projects, testimonials...) that the real homepage does not have.
-- This keeps that design (per-section drafts, publish, unpublish, reorder, history) and adapts it to the nine sections
-- the homepage actually has:
--   hero, what_we_do, case_studies, process, stats, philosophy, faq, contact, vision_mission
--
--   * The eight old placeholder rows are removed ONLY if they are still untouched (empty and unpublished). If anyone
--     had edited one, this migration stops with an error instead of deleting their work.
--   * Content rules live in ONE spec (cms_private.homepage_spec) that the website, the admin forms and the database all
--     follow. Drafts and published rows are both validated in the database.
--   * The nine rows are seeded as PUBLISHED with exactly what the homepage says today.
--   * Visitors can read a section only if it is published AND switched on.
--
-- Rollback: supabase/rollbacks/20261201180000_cms_homepage_down.sql
-- ============================================================================

begin;

-- 1. The rules, as data ------------------------------------------------------------------------------------------
create or replace function cms_private.homepage_spec(p_key text)
returns jsonb
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select case p_key
    when 'hero' then '{"t":"obj","label":"Hero","fields":{"video_sources":{"t":"list","label":"Background video","min":0,"max":3,"item":{"t":"asset","label":"Video address","req":true}},"headline_start":{"t":"text","label":"Headline","max":120,"req":true},"headline_em":{"t":"text","label":"Headline, italic part","max":60},"headline_highlight":{"t":"text","label":"Headline, highlighted part","max":60},"description":{"t":"text","label":"Description","max":600},"primary_cta":{"t":"cta","label":"Main button"},"secondary_cta":{"t":"cta","label":"Second button"},"stats":{"t":"list","label":"Headline number","min":0,"max":6,"item":{"t":"obj","label":"Headline number","fields":{"target":{"t":"num","label":"Number","min":0,"max":1000000,"req":true},"prefix":{"t":"text","label":"Before the number","max":4},"suffix":{"t":"text","label":"After the number","max":6},"decimals":{"t":"num","label":"Decimal places","min":0,"max":2,"int":true},"label":{"t":"text","label":"Caption","max":60,"req":true}}}},"ticker":{"t":"list","label":"Ticker item","min":0,"max":20,"item":{"t":"text","label":"Ticker item","max":40,"req":true}}}}'::jsonb
    when 'what_we_do' then '{"t":"obj","label":"What we do","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"title","label":"Heading"},"description":{"t":"text","label":"Description","max":400},"tiles":{"t":"list","label":"Tile","min":2,"max":4,"item":{"t":"obj","label":"Tile","fields":{"image":{"t":"asset","label":"Image","req":true},"alt":{"t":"text","label":"Image description","max":120},"caption":{"t":"text","label":"Caption","max":60,"req":true}}}}}}'::jsonb
    when 'case_studies' then '{"t":"obj","label":"Case studies","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"title","label":"Heading"},"items":{"t":"list","label":"Case study","min":1,"max":3,"item":{"t":"obj","label":"Case study","fields":{"eyebrow":{"t":"text","label":"Small label","max":40},"title":{"t":"text","label":"Title","max":160,"req":true},"body":{"t":"text","label":"Summary","max":500},"image":{"t":"asset","label":"Image"},"image_alt":{"t":"text","label":"Image description","max":120},"stats":{"t":"list","label":"Result","min":0,"max":4,"item":{"t":"obj","label":"Result","fields":{"value":{"t":"text","label":"Figure","max":12,"req":true},"label":{"t":"text","label":"Caption","max":40,"req":true}}}}}}}}}'::jsonb
    when 'process' then '{"t":"obj","label":"How we work","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"title","label":"Heading"},"steps":{"t":"list","label":"Step","min":1,"max":8,"item":{"t":"obj","label":"Step","fields":{"title":{"t":"text","label":"Title","max":80,"req":true},"body":{"t":"text","label":"Description","max":400}}}},"image":{"t":"asset","label":"Image"},"image_alt":{"t":"text","label":"Image description","max":120}}}'::jsonb
    when 'stats' then '{"t":"obj","label":"Numbers","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"title","label":"Heading"},"items":{"t":"list","label":"Number","min":1,"max":8,"item":{"t":"obj","label":"Number","fields":{"value":{"t":"text","label":"Figure","max":12,"req":true},"label":{"t":"text","label":"Caption","max":80,"req":true},"sub":{"t":"text","label":"Detail line","max":120}}}}}}'::jsonb
    when 'philosophy' then '{"t":"obj","label":"Philosophy","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"title","label":"Heading"},"body":{"t":"text","label":"Paragraph","max":600},"bullets":{"t":"list","label":"Bullet","min":0,"max":8,"item":{"t":"text","label":"Bullet","max":200,"req":true}},"image":{"t":"asset","label":"Image"},"image_alt":{"t":"text","label":"Image description","max":120}}}'::jsonb
    when 'faq' then '{"t":"obj","label":"FAQ","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"title","label":"Heading"},"items":{"t":"list","label":"Question","min":1,"max":30,"item":{"t":"obj","label":"Question","fields":{"q":{"t":"text","label":"Question","max":200,"req":true},"a":{"t":"text","label":"Answer","max":1500,"req":true}}}}}}'::jsonb
    when 'contact' then '{"t":"obj","label":"Contact","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"title","label":"Heading"},"intro":{"t":"text","label":"Introduction","max":300},"cards":{"t":"list","label":"Card","min":0,"max":4,"item":{"t":"obj","label":"Card","fields":{"icon":{"t":"text","label":"Icon","max":8},"title":{"t":"text","label":"Title","max":60,"req":true},"body":{"t":"text","label":"Text","max":300},"link_text":{"t":"text","label":"Link text","max":80},"link_href":{"t":"link","label":"Link address"}}}},"image":{"t":"asset","label":"Image"},"image_alt":{"t":"text","label":"Image description","max":120},"form_title":{"t":"text","label":"Form heading","max":80},"form_intro":{"t":"text","label":"Form introduction","max":300},"success_message":{"t":"text","label":"Success message","max":200},"error_message":{"t":"text","label":"Error message","max":200},"footnote":{"t":"text","label":"Small print under the form","max":120}}}'::jsonb
    when 'vision_mission' then '{"t":"obj","label":"Vision and mission","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"title","label":"Heading"},"vision":{"t":"obj","label":"Vision","fields":{"label":{"t":"text","label":"Label","max":30},"heading":{"t":"text","label":"Heading","max":160,"req":true},"body":{"t":"text","label":"Text","max":500}}},"mission":{"t":"obj","label":"Mission","fields":{"label":{"t":"text","label":"Label","max":30},"heading":{"t":"text","label":"Heading","max":160,"req":true},"body":{"t":"text","label":"Text","max":500}}},"pillars":{"t":"list","label":"Value","min":0,"max":8,"item":{"t":"obj","label":"Value","fields":{"icon":{"t":"text","label":"Icon","max":8},"label":{"t":"text","label":"Name","max":30,"req":true}}}}}}'::jsonb
    else null
  end
$$;

create or replace function cms_private.safe_asset_url(u text)
returns boolean
language sql
immutable
set search_path = pg_catalog, cms_private, pg_temp
as $$
  select cms_private.safe_url(u) and (u ~ '^/' or u ~* '^https://')
$$;

-- 2. A small validator that reads the spec (mirrors lib/cms/homepage-spec.ts) -------------------------------------
create or replace function cms_private.v_fields(o jsonb, fields jsonb, prefix text)
returns void
language plpgsql
immutable
set search_path = pg_catalog, cms_private, pg_temp
as $$
declare r record;
begin
  for r in select key as k, value as f from jsonb_each(fields) loop
    perform cms_private.v_node(o -> r.k, r.f, case when prefix = '' then r.f ->> 'label' else prefix || ': ' || (r.f ->> 'label') end);
  end loop;
end;
$$;

create or replace function cms_private.v_node(v jsonb, n jsonb, lbl text)
returns void
language plpgsql
immutable
set search_path = pg_catalog, cms_private, pg_temp
as $$
declare
  t text := n ->> 't';
  req boolean := coalesce((n ->> 'req')::boolean, false);
  absent boolean := (v is null or jsonb_typeof(v) = 'null');
  s text; num numeric; arr jsonb; it jsonb; i int := 0; item jsonb; ilabel text; k text;
begin
  if t = 'text' then
    if absent then
      if req then raise exception '% is required.', lbl using errcode = '22023'; end if;
      return;
    end if;
    if jsonb_typeof(v) <> 'string' then raise exception '% must be text.', lbl using errcode = '22023'; end if;
    s := v #>> '{}';
    if req and s ~ '^[[:space:]]*$' then raise exception '% is required.', lbl using errcode = '22023'; end if;
    if char_length(s) > (n ->> 'max')::int then
      raise exception '% must be % characters or fewer.', lbl, n ->> 'max' using errcode = '22023';
    end if;

  elsif t = 'link' or t = 'asset' then
    if absent or v = '""'::jsonb then
      if req then raise exception '% is required.', lbl using errcode = '22023'; end if;
      return;
    end if;
    if t = 'link' and (jsonb_typeof(v) <> 'string' or not cms_private.safe_url(v #>> '{}')) then
      raise exception '% must start with / or https:// (or be a #anchor, mailto: or tel: link).', lbl using errcode = '22023';
    end if;
    if t = 'asset' and (jsonb_typeof(v) <> 'string' or not cms_private.safe_asset_url(v #>> '{}')) then
      raise exception '% must be a path starting with / or an https:// address.', lbl using errcode = '22023';
    end if;

  elsif t = 'num' then
    if absent then
      if req then raise exception '% is required.', lbl using errcode = '22023'; end if;
      return;
    end if;
    if jsonb_typeof(v) <> 'number' then raise exception '% must be a number.', lbl using errcode = '22023'; end if;
    num := (v #>> '{}')::numeric;
    if coalesce((n ->> 'int')::boolean, false) and num <> trunc(num) then
      raise exception '% must be a whole number.', lbl using errcode = '22023';
    end if;
    if num < (n ->> 'min')::numeric or num > (n ->> 'max')::numeric then
      raise exception '% must be between % and %.', lbl, n ->> 'min', n ->> 'max' using errcode = '22023';
    end if;

  elsif t = 'title' then
    if absent then raise exception '% is required.', lbl using errcode = '22023'; end if;
    if jsonb_typeof(v) <> 'object' then raise exception '% is not valid.', lbl using errcode = '22023'; end if;
    foreach k in array array['before', 'em', 'after'] loop
      if (v -> k) is not null and jsonb_typeof(v -> k) <> 'null' then
        if jsonb_typeof(v -> k) <> 'string' then raise exception '% must be text.', lbl using errcode = '22023'; end if;
        if char_length(v ->> k) > 120 then raise exception '% must be 120 characters or fewer.', lbl using errcode = '22023'; end if;
      end if;
    end loop;
    if coalesce(v ->> 'before', '') ~ '^[[:space:]]*$' and coalesce(v ->> 'em', '') ~ '^[[:space:]]*$' and coalesce(v ->> 'after', '') ~ '^[[:space:]]*$' then
      raise exception '% is required.', lbl using errcode = '22023';
    end if;

  elsif t = 'cta' then
    if absent then return; end if;
    if jsonb_typeof(v) <> 'object' then raise exception '% is not valid.', lbl using errcode = '22023'; end if;
    perform cms_private.v_node(v -> 'text', jsonb_build_object('t', 'text', 'max', 40), lbl || ' text');
    perform cms_private.v_node(v -> 'href', jsonb_build_object('t', 'link'), lbl || ' address');
    if coalesce(v ->> 'text', '') !~ '^[[:space:]]*$' and coalesce(v ->> 'href', '') = '' then
      raise exception '% needs a destination.', lbl using errcode = '22023';
    end if;

  elsif t = 'obj' then
    if not absent and jsonb_typeof(v) <> 'object' then raise exception '% is not valid.', lbl using errcode = '22023'; end if;
    perform cms_private.v_fields(case when absent then '{}'::jsonb else v end, n -> 'fields', lbl);

  elsif t = 'list' then
    if not absent and jsonb_typeof(v) <> 'array' then raise exception '% must be a list.', lbl using errcode = '22023'; end if;
    arr := case when absent then '[]'::jsonb else v end;
    if jsonb_array_length(arr) < (n ->> 'min')::int then raise exception '%: add at least %.', lbl, n ->> 'min' using errcode = '22023'; end if;
    if jsonb_array_length(arr) > (n ->> 'max')::int then raise exception '%: at most % items.', lbl, n ->> 'max' using errcode = '22023'; end if;
    item := n -> 'item';
    for it in select e from jsonb_array_elements(arr) e loop
      i := i + 1;
      ilabel := (item ->> 'label') || ' ' || i;
      if item ->> 't' = 'obj' then
        if jsonb_typeof(it) <> 'object' then raise exception '% is not valid.', ilabel using errcode = '22023'; end if;
        perform cms_private.v_fields(it, item -> 'fields', ilabel);
      else
        perform cms_private.v_node(it, item, ilabel);
      end if;
    end loop;
  end if;
end;
$$;

-- Replaces the earlier generic validator (same name and signature, so the existing publish function keeps working).
create or replace function cms_private.validate_homepage_content(p_key text, p jsonb)
returns void
language plpgsql
immutable
set search_path = pg_catalog, cms_private, pg_temp
as $$
declare spec jsonb := cms_private.homepage_spec(p_key);
begin
  if spec is null then raise exception 'Unknown homepage section: %', p_key using errcode = '22023'; end if;
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'The content is not valid.' using errcode = '22023'; end if;
  if pg_column_size(p) > 65536 then raise exception 'This section is too large (64 KB at most).' using errcode = '22023'; end if;
  perform cms_private.v_fields(p, spec -> 'fields', '');
end;
$$;

-- 3. Sections: the nine real ones ---------------------------------------------------------------------------------
delete from public.cms_homepage_sections
 where content = '{}'::jsonb and status = 'unpublished'
   and section_key in ('hero', 'intro', 'solutions', 'industries', 'stats', 'featured_projects', 'testimonials', 'final_cta');

alter table public.cms_homepage_sections drop constraint if exists cms_homepage_sections_section_key_check;
alter table public.cms_homepage_sections
  add constraint cms_homepage_sections_section_key_check check (section_key in ('hero', 'what_we_do', 'case_studies', 'process', 'stats', 'philosophy', 'faq', 'contact', 'vision_mission'));

-- Validate every write to either table, so nothing invalid can be stored as a draft or published.
create or replace function cms_private.validate_homepage_row()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform cms_private.validate_homepage_content(new.section_key, new.content);
  return new;
end;
$$;

drop trigger if exists cms_homepage_sections_validate on public.cms_homepage_sections;
create trigger cms_homepage_sections_validate before insert or update on public.cms_homepage_sections
  for each row execute function cms_private.validate_homepage_row();
drop trigger if exists cms_homepage_drafts_validate on public.cms_homepage_drafts;
create trigger cms_homepage_drafts_validate before insert or update on public.cms_homepage_drafts
  for each row execute function cms_private.validate_homepage_row();

-- Visitors see a section only when it is published AND switched on.
drop policy if exists cms_homepage_sections_public_read on public.cms_homepage_sections;
create policy cms_homepage_sections_public_read on public.cms_homepage_sections
  for select to anon, authenticated using (status = 'published' and is_visible);

-- 4. Show / hide a section (audited) --------------------------------------------------------------------------------
create or replace function public.cms_set_homepage_visibility(p_key text, p_visible boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform cms_private.assert_cms_admin();
  update public.cms_homepage_sections set is_visible = p_visible where section_key = p_key;
  if not found then raise exception 'Unknown section %', p_key using errcode = 'P0002'; end if;
  insert into public.activity_log (team_member_id, action_type, related_table, related_id, detail)
    values (auth.uid(), 'cms_' || case when p_visible then 'show' else 'hide' end, 'cms_homepage_sections', p_key,
            case when p_visible then 'Showed' else 'Hid' end || ' homepage section');
  return jsonb_build_object('section_key', p_key, 'is_visible', p_visible);
end;
$$;

revoke all on function public.cms_set_homepage_visibility(text, boolean) from public, anon;
grant execute on function public.cms_set_homepage_visibility(text, boolean) to authenticated;

-- 5. Seed: what the homepage says today ----------------------------------------------------------------------------
insert into public.cms_homepage_sections (section_key, label, display_order, is_visible, content, status, published_at)
  values ('hero', 'Hero and ticker', 10, true, '{"video_sources":["https://videos.pexels.com/video-files/3141208/3141208-uhd_2560_1440_30fps.mp4","https://videos.pexels.com/video-files/3141208/3141208-hd_1920_1080_30fps.mp4"],"headline_start":"Training data that","headline_em":"moves","headline_highlight":"AI forward","description":"From agentic task environments to safety red-teaming — we build premium data solutions that integrate deep human expertise with scalable technology to accelerate frontier AI development.","primary_cta":{"text":"Talk to an expert →","href":"/contact"},"secondary_cta":{"text":"Explore solutions","href":"/solutions"},"stats":[{"target":135,"prefix":"","suffix":"+","decimals":0,"label":"Active contributors"},{"target":15,"prefix":"","suffix":"+","decimals":0,"label":"Domains of expertise"},{"target":80,"prefix":"","suffix":"%+","decimals":0,"label":"Hold advanced degrees"},{"target":4.2,"prefix":"","suffix":"★","decimals":1,"label":"Client satisfaction"}],"ticker":["Environment Generation","Red-Teaming & Safety","Agentic Datasets","RLHF & Preference Data","STEM & Scientific Data","Multilingual Data","Legal & Compliance","Medical Reasoning","Code Evaluation","Custom Engagements"]}'::jsonb, 'published', now())
  on conflict (section_key) do nothing;

insert into public.cms_homepage_sections (section_key, label, display_order, is_visible, content, status, published_at)
  values ('what_we_do', 'What we do', 20, true, '{"label":"What we do","title":{"before":"Powering the frontier of ","em":"AI development","after":""},"description":"From LiDAR perception pipelines to agentic training environments — we collect, curate, and annotate the world''s most complex AI training data.","tiles":[{"image":"https://images.unsplash.com/photo-1677442135703-1787eea5ce01?w=800&q=85&auto=format&fit=crop","alt":"Agentic AI Environments","caption":"Agentic AI Environments"},{"image":"https://plus.unsplash.com/premium_photo-1741466913893-f66b4100cb0d?q=80&w=870&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D","alt":"LiDAR and Perception Data","caption":"LiDAR & Perception Data"},{"image":"https://images.unsplash.com/photo-1563986768494-4dee2763ff3f?w=800&q=85&auto=format&fit=crop","alt":"Safety and Red-Teaming","caption":"Safety & Red-Teaming"},{"image":"https://images.unsplash.com/photo-1677212004257-103cfa6b59d0?q=80&w=464&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D","alt":"RLHF and Human Feedback","caption":"RLHF & Human Feedback"}]}'::jsonb, 'published', now())
  on conflict (section_key) do nothing;

insert into public.cms_homepage_sections (section_key, label, display_order, is_visible, content, status, published_at)
  values ('case_studies', 'Case studies', 30, true, '{"label":"In practice","title":{"before":"From the ","em":"field","after":""},"items":[{"eyebrow":"Featured case study","title":"Building 4,000 adversarial prompts for a frontier safety benchmark","body":"A leading AI lab needed diverse, creative adversarial content that couldn''t be generated by the model being tested. We mobilised 90 specialist contributors across 6 weeks to deliver an industry-defining safety benchmark.","image":"https://images.unsplash.com/photo-1551836022-4c4c79ecde51?w=900&q=85&auto=format&fit=crop","image_alt":"AI safety researchers","stats":[{"value":"4K","label":"adversarial prompts"},{"value":"6 wks","label":"end-to-end"},{"value":"0.94","label":"quality score"}]},{"eyebrow":"Case study","title":"Agentic coding environments for multi-step software tasks","body":"We designed 2,000 realistic software engineering tasks across Python, TypeScript, and Go — each with ground-truth solutions verified by senior engineers.","image":"","image_alt":"","stats":[{"value":"1K","label":"task environments"},{"value":"3","label":"languages covered"}]},{"eyebrow":"Case study","title":"Medical reasoning preference dataset for a clinical AI assistant","body":"60 clinicians across three specialties ranked AI-generated medical responses — producing a high-signal RLHF dataset that improved clinical accuracy by 18%.","image":"","image_alt":"","stats":[{"value":"60","label":"annotators"},{"value":"+18%","label":"accuracy lift"}]}]}'::jsonb, 'published', now())
  on conflict (section_key) do nothing;

insert into public.cms_homepage_sections (section_key, label, display_order, is_visible, content, status, published_at)
  values ('process', 'How we work', 40, true, '{"label":"How we work","title":{"before":"From brief to ","em":"delivery","after":""},"steps":[{"title":"Discovery & Scoping","body":"A deep-dive call to understand your model, use case, quality bar, and timeline. We design the taxonomy and task spec together — collaboratively."},{"title":"Expert Selection","body":"We hand-pick contributors from our vetted network based on domain expertise, annotation style, and calibration performance on your task type."},{"title":"Pilot & Calibration","body":"A small pilot batch is reviewed together. We iterate on guidelines and calibrate contributors before committing to full production."},{"title":"Production & QA","body":"Full-scale production with multi-layer review, IAA monitoring, and weekly progress reports delivered directly to your team."},{"title":"Delivery & Iteration","body":"Versioned, documented datasets delivered in your preferred format. We remain available for follow-up batches and expansions."}],"image":"https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=900&q=85&auto=format&fit=crop","image_alt":"LiDAR autonomous vehicle sensor technology"}'::jsonb, 'published', now())
  on conflict (section_key) do nothing;

insert into public.cms_homepage_sections (section_key, label, display_order, is_visible, content, status, published_at)
  values ('stats', 'Numbers', 50, true, '{"label":"Scale & impact","title":{"before":"Numbers that ","em":"speak for themselves","after":""},"items":[{"value":"8K+","label":"Tasks completed to date","sub":"Across all client projects since founding"},{"value":"48h","label":"Avg. time to first proposal","sub":"After initial scoping call"},{"value":"94.1%","label":"On-time delivery rate","sub":"Across all production projects"},{"value":"0.92","label":"Average IAA score","sub":"Across complex annotation tasks"}]}'::jsonb, 'published', now())
  on conflict (section_key) do nothing;

insert into public.cms_homepage_sections (section_key, label, display_order, is_visible, content, status, published_at)
  values ('philosophy', 'Philosophy', 60, true, '{"label":"Our philosophy","title":{"before":"We believe in ","em":"human intelligence","after":" at the core"},"body":"Synthetic data has its place — but the frontier of AI capability is still defined by the quality of human-generated signal. We exist to make that signal accessible, at scale, without sacrificing the nuance that makes it valuable.","bullets":["Every dataset is built by humans — no AI-generated fill-in, ever","We publish our quality methodology openly — ask us for our QA framework","Contributors are paid fairly and treated as professionals, not gig workers","We maintain long-term relationships with contributors, ensuring consistency across your projects"],"image":"https://plus.unsplash.com/premium_photo-1730133744101-9ccb86a3eddf?q=80&w=725&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D","image_alt":"Research expert reviewing data"}'::jsonb, 'published', now())
  on conflict (section_key) do nothing;

insert into public.cms_homepage_sections (section_key, label, display_order, is_visible, content, status, published_at)
  values ('faq', 'FAQ', 70, true, '{"label":"Common questions","title":{"before":"Frequently ","em":"asked","after":""},"items":[{"q":"How do you ensure contributor quality?","a":"Every contributor goes through structured onboarding: credential review, domain knowledge test, and calibration tasks scored against gold-standard examples. During production, we monitor inter-annotator agreement continuously and remove contributors whose scores fall below threshold. Project leads conduct spot checks at regular intervals."},{"q":"What''s the minimum project size?","a":"We typically work best on projects of 1,000 tasks or more. For smaller exploratory pilots, we offer a structured 200-task pilot package to test fit before scaling. Get in touch and we''ll find an approach that works for your situation and budget."},{"q":"Can you handle confidential or proprietary content?","a":"Yes. All contributors sign NDAs before accessing any project materials. We can work within your preferred data handling environment — including air-gapped annotation setups, your own VPC, or Diraflow''s SOC 2-aligned infrastructure. Data security is standard, not an add-on."},{"q":"How quickly can you start a new project?","a":"For well-defined tasks with clear guidelines, we can typically begin a pilot within 5–7 business days of scope sign-off. More complex projects requiring custom tooling or specialised contributor recruitment may take 2–3 weeks to spin up. We''ll give you an honest timeline during scoping."},{"q":"Do you work with academic or non-profit research teams?","a":"Absolutely. We work with research labs, universities, and non-profit AI organisations. We offer flexible engagement structures for academic budgets — reach out and let''s talk about what''s possible."},{"q":"What data formats do you deliver in?","a":"We deliver in whatever format your training pipeline expects — JSON, JSONL, CSV, Parquet, HuggingFace datasets, and more. Full schema documentation, versioning, and incremental or batch delivery depending on your workflow."},{"q":"Can you guarantee zero AI-generated content in my dataset?","a":"Yes. This is a foundational commitment at Diraflow — all work is produced by verified human contributors. Our QA pipeline includes AI-content detection checks, and any flagged output is reviewed and rejected before delivery. We can provide signed attestations on request."},{"q":"How do you price projects?","a":"Pricing depends on task complexity, required expertise, review depth, and volume. After scoping we provide a fixed per-task rate along with a total project estimate. We never upcharge mid-project — if scope changes, we re-quote transparently."},{"q":"Do you support multilingual or low-resource language data?","a":"Yes. We produce original human content in 30+ languages with native-speaker contributors. For low-resource languages, we work with in-region partners and linguists to maintain cultural fidelity and correct dialect handling."},{"q":"Who owns the data once it''s delivered?","a":"You do. All deliverables transfer to the client on payment, with full IP assignment. We retain no rights to re-use, re-sell, or reference your data in other engagements."},{"q":"Do you build evaluation harnesses as well as training data?","a":"Yes. Many engagements pair training data with custom evaluation suites — including held-out benchmarks, scoring rubrics, and automated grading pipelines — so you can measure lift from the data you commission."},{"q":"Can we work with a dedicated team across multiple projects?","a":"Absolutely. For partners with recurring needs we set up a dedicated pod — a stable group of contributors, a lead reviewer, and a project manager — so institutional knowledge compounds across projects."}]}'::jsonb, 'published', now())
  on conflict (section_key) do nothing;

insert into public.cms_homepage_sections (section_key, label, display_order, is_visible, content, status, published_at)
  values ('contact', 'Contact', 80, true, '{"label":"Get in touch","title":{"before":"Start a ","em":"conversation","after":""},"intro":"Tell us about your project and we''ll respond within one business day with initial thoughts and next steps.","cards":[{"icon":"✉️","title":"Email us","body":"For project enquiries, quotes, and general questions.","link_text":"contact@diraflowai.com","link_href":"mailto:contact@diraflowai.com"},{"icon":"🌍","title":"Remote-first","body":"We work with clients across North America, Europe, Africa, and Asia. No timezone is too cumbersome — we''ll make it work.","link_text":"","link_href":""},{"icon":"⚡","title":"Fast response","body":"We respond to all project enquiries within one business day. For urgent timelines, mention it and we''ll prioritise.","link_text":"","link_href":""}],"image":"https://images.unsplash.com/photo-1600880292089-90a7e086ee0c?w=800&q=80&auto=format&fit=crop","image_alt":"Collaborative work","form_title":"Send us a brief","form_intro":"Include your use case, approximate task volume, and desired timeline and we''ll come back with a tailored proposal.","success_message":"✓ Brief received! We''ll be in touch within one business day.","error_message":"Something went wrong — please email us at contact@diraflowai.com","footnote":"We respond within one business day."}'::jsonb, 'published', now())
  on conflict (section_key) do nothing;

insert into public.cms_homepage_sections (section_key, label, display_order, is_visible, content, status, published_at)
  values ('vision_mission', 'Vision and mission', 90, true, '{"label":"Our purpose","title":{"before":"What we ","em":"stand for","after":""},"vision":{"label":"Vision","heading":"A world where AI empowers everyone equally","body":"To accelerate the growth of trusted and accessible AI across Africa, empowering industries, businesses, and communities through human-centered innovation."},"mission":{"label":"Mission","heading":"Safety-first AI, at every stage of the lifecycle","body":"To train, develop, and deploy reliable AI systems that help organizations automate operations, improve decision-making, and scale efficiently through intelligent technology and human expertise."},"pillars":[{"icon":"⚖️","label":"Fairness"},{"icon":"🔍","label":"Transparency"},{"icon":"🛡️","label":"Safety"},{"icon":"📋","label":"Accountability"},{"icon":"🤝","label":"Trust"},{"icon":"💡","label":"Robustness"}]}'::jsonb, 'published', now())
  on conflict (section_key) do nothing;

commit;
