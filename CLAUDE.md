# Codename: Santa: handoff notes for Claude

Read this first. It is the full picture of the project as of **2026-12-13**, written so a new
conversation can continue without the old one. Keep it up to date when something important changes.

## What this is
A family **Secret Santa** website. Everyone joins with a name, a 4-digit PIN and 3–20 wishes.
A draw makes one secret loop (each person buys for exactly one other). Nobody knows who their
Santa is until **reveal night**, which plays as a 3D show on the TV.

- Live site: https://beewilde.github.io/codename-santa/ (GitHub Pages, served from `main`)
- Repo: https://github.com/Beewilde/codename-santa
- Backend: Supabase project **christmas-exchange** (Postgres functions only, no direct table access)
- Organizer / admin: Brian (the repo owner)

## Current state (2026-12-13)
- Admin PIN **is set** (only Brian knows it; never ask for it or type it).
- Phase: `registration`. 1 person had joined.
- Registration closes **Fri Dec 18, 11:59 PM** Philippine time (`2026-12-18T15:59:00Z`).
- Reveal night **Thu Dec 24, 8:00 PM** Philippine time (`2026-12-24T12:00:00Z`).
- Budget ₱500 – ₱1,000. No prize set yet.
- The draw has **not** been run.
- Things not yet seen working with real data (only tested with fake data):
  - codenames being handed out at registration close
  - "My mission" showing your own codename after a real login

## Rules the design must keep (privacy)
1. **Sealed wall.** While registration is open nobody has a codename and the Wish Wall shows only
   sealed envelopes. Otherwise a new tag appearing right after someone joins would reveal who it is.
   When registration closes (deadline passes, admin locks it, or the draw runs), everyone gets a
   random codename **at the same moment**.
2. **Wishes never go on the wall.** The wall shows codenames only. A person's wishes are seen only by
   their Santa (in My mission) and by everyone on reveal night.
3. You see **your own codename** privately in My mission once the wall opens (Brian's choice).
4. **The admin never sees pairs.** The admin panel shows names, wish counts, bought/guessed flags,
   never who has whom. The 3D draw show in admin is decoration only: its ring order is random.
5. The Family list shows names but never next to a codename.
6. Honest limit: whoever owns the Supabase account could read the raw tables. That relies on trust.

## Files
| File | What it does |
|---|---|
| `index.html` | The one page: 3D canvas, loader, header (brand, `?` tour button, countdown pill), bottom dock, side/bottom panel |
| `assets/village.js` | three.js village: builders, sky/aurora/bloom, controls (drag orbit+tilt, pinch/wheel zoom, double-tap reset, arrow/+/- keys), lanterns (members), gifts under tree, sealed/codename board, draw show, dock icons. API: `focus, setWall(list, sealedCount), setMembers, setGifts, setInset, setZoom, hint, playDraw, bounce, resetView, screenPos, celebrate` |
| `assets/app.js` | Panels (info/countdown, wall, family, join, mission, admin), routing by `#hash`, boot, fold-and-fly letter animation on join, `openTour()` |
| `assets/tour.js` | First-visit walkthrough (8 steps, Skip, shown once via localStorage `cs_tour_done`; `?` button and a button in the Countdown panel replay it) |
| `assets/admin-panel.js` | Admin: PIN setup/login, phase buttons, 3D draw, people list (Away / Reset PIN / Remove), register someone, settings, reveal links |
| `assets/api.js` | `rpc()` to Supabase, session (localStorage `cs_session`), helpers. The anon key in here is the **public** key and is fine in the browser |
| `assets/village.css` | All styles |
| `reveal.html` | Reveal Stage for the TV, self-contained (fire letters, slot reel, burning decoy tiles, name rising from flames). `reveal.html?demo=1` = fake family, saves nothing |
| `join.html`, `wall.html`, `mission.html`, `admin.html` | Old links; they just redirect to `index.html#<panel>` |
| `supabase/2026-12-13-sealed-wall.sql` | Database update already applied on 2026-12-13 |
| `supabase/2026-12-19-wish-limit-20.sql` | Raises the max wishes in `_register` from 7 to 20. **Not yet run** |

Static site, no build step, no npm. three.js 0.170.0 comes from jsDelivr through the import map in
`index.html`; bloom post-processing is imported dynamically (falls back to no bloom).
Admin PIN is kept in sessionStorage `cs_admin` (reveal.html reuses it).

## Database (Supabase)
Tables (all blocked for the public key): `participants, wishes, settings, pairs, questions, guesses, reveals`.
Everything goes through `SECURITY DEFINER` functions; helper functions starting with `_` are revoked from the public.

Public: `public_info` (includes `sealed`), `wall` (codenames only, empty while sealed), `register`, `login`,
`mission` (includes `my_codename`, `sealed`), `edit_wishes`, `ask`, `answer`, `set_guess`, `mark_bought`.
Admin (need admin PIN): `admin_setup, admin_status, admin_set_phase, admin_draw(p_force), admin_save_settings,
admin_register, admin_set_absent, admin_reset_pin, admin_remove, admin_reveal_data, admin_mark_revealed`.
Phases: `registration` → `locked` → `drawn` → `reveal`.

**Claude cannot reach the database** (only the public key). The full function code is not in the repo.
To change the database:
1. Ask Brian to run this read-only query in Supabase (SQL Editor → New query) and paste the result:
   `select pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public';`
2. Write the change as a new dated file in `supabase/`, safe to run twice, wrapped in `begin; … commit;`,
   with `revoke execute … from public, anon, authenticated` on any new `_` helper.
3. Brian runs it in the SQL Editor. Then verify from the browser with read-only calls (e.g. `public_info`, `wall`).
Keep the website working with both the old and new database while the script is not yet run.

## How to deploy
Push to `main`; GitHub Pages rebuilds in about a minute.
- On Brian's PC a plain `git push` hangs on a hidden login prompt. Push through the GitHub CLI login instead:
  `git -c credential.helper= -c "credential.helper=!gh auth git-credential" push origin main`
- Check the build: `gh api repos/Beewilde/codename-santa/pages/builds/latest --jq '.status + " " + .commit'`
- Then open the live site and check the browser console for errors.
- GitHub Pages caches files for ~10 minutes, so visitors can briefly get an old file mixed with a new
  one. New code should not crash if a function from another file is missing (see the `setZoom` guard in tour.js).
- `git fetch` before committing; Brian wants direct pushes to `main` (no PRs) for this project.

## How to test safely
- Local server: `python -m http.server 8765 --bind 127.0.0.1` in the repo, then open http://127.0.0.1:8765/
- **Never** register test people, set the admin PIN, run the draw, or change settings on the real database.
  Fake the database instead: replace `window.fetch` in the browser tab so `/rpc/<name>` returns made-up
  JSON (a temporary test page that loads the fake before `app.js` works well; delete it before committing).
- Reveal show: `reveal.html?demo=1`.
- Clear any fake `cs_session` / `cs_admin` from storage afterwards.
- Screenshots from a hidden or background browser pane can show a frozen frame; take another one.

## Working with Brian
- IT student, learning to use Claude well. Explain what you're doing and why in plain language, and name
  the Claude feature used (skill, subagent, memory, MCP, etc.). His global CLAUDE.md has the rest.
- Keep changes small and focused. Give PowerShell commands when he needs to run something.
- Family members use phones a lot: always check mobile (375×812) too.
- Palette: midnight #101a3a, paper #f5f8fd, parol red #d42f3c, gold #ffc340, pine #1f6e57, ink #18203d.
  Font: Bricolage Grotesque. Low-poly 3D look (flat shading).

## History (short)
1. Built the site from Brian's plan (separate pages).
2. Turned it into one 3D village page; admin moved in (snowman) with a 3D draw show.
3. Better controls, Christmas lighting/bloom/aurora, fold-and-fly letter on join, fire effects on reveal night;
   removed old `style.css` / `scene.js`.
4. First-visit walkthrough with Skip and a `?` replay button.
5. Sealed wall + private codenames + wishes removed from the public wall (database script applied).
