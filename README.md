# Codename: Santa 🎅

A family Christmas gift exchange: secret codename wishlists, a random loop draw, and a 3D reveal show for the TV.

Everything for the family happens on **one page** (`index.html`): a low-poly 3D village where each building opens a panel.

| Tap this in the village | What opens |
|---|---|
| 📮 Post office | Join: name, 4-digit PIN, 3–20 wishes |
| ⛄ Snowman (or `index.html#admin`) | Admin: phase buttons with a 3D draw show, step guide, people list (away / reset PIN / remove), register someone, dates/budget/prize, Reveal Stage links |
| 🪧 Notice board | Wish Wall: every codename tag, no names |
| 🏠 House | Family: who has joined (one lantern each) and the gift tracker |
| 🔍 Igloo | My mission: PIN login, your target's codename and wishlist, anonymous Q&A, Guess-your-Santa |
| ⭐ Big tree with the parol | Countdown, budget, prize, how it works |

`join.html`, `wall.html`, `mission.html` and `admin.html` now just forward to the matching panel (`index.html#join` etc.), so old links still work.

| Separate page | What they're for |
|---|---|
| `reveal.html` | 3D Reveal Stage for the TV (`reveal.html?demo=1` = demo with a fake family) |

Code: `assets/village.js` (three.js village, intro animation, 3D dock icons), `assets/app.js` (panels), `assets/admin-panel.js` (admin), `assets/village.css`.

Backend: Supabase (Postgres functions + Row Level Security). The browser never reads the pairs table; every action goes through a PIN-checked function.
Static site, no build step. three.js loads from jsDelivr.
