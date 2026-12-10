# Codename: Santa 🎅

A family Christmas gift exchange: secret codename wishlists, a random loop draw, and a 3D reveal show for the TV.

| Page | What it's for |
|---|---|
| `index.html` | Home: countdown, budget, gift tracker |
| `join.html` | Register: name, 4-digit PIN, 3–7 wishes |
| `wall.html` | All wishlists by codename, no names |
| `mission.html` | Your target's codename + wishlist, anonymous Q&A, Guess-your-Santa |
| `admin.html` | Settings, register someone, lock, draw, open reveal night |
| `reveal.html` | 3D Reveal Stage for the TV (`reveal.html?demo=1` = demo with a fake family) |

Backend: Supabase (Postgres functions + Row Level Security). The browser never reads the pairs table; every action goes through a PIN-checked function.
Static site, no build step. three.js loads from jsDelivr.
