# The CodeBreakers Club website

The 3D website of The CodeBreakers (TCB) club, with Byte, our mascot, as the guide.

**Live:** https://tcb-website-blond.vercel.app

## What's inside

- **Intro loader** drawn in code: a tour of the club's teams that ends with Byte waving.
- **Hero** with a 3D Byte that follows your pointer (click him).
- **The Digital Odyssey**: one persistent WebGL world sits behind the whole page: a low-poly digital ocean under a night sky. Byte's pirate ship sails an S-shaped route across three zones (Open Ocean, Citadel Approach, Inner Citadel) and docks at a harbour island for each of the nine scenes, while a cobalt citadel rises out of the sea. The world is never recreated; one controller (GSAP ScrollTrigger + Lenis) drives it, with no scroll-jacking. Under reduced motion it only redraws on scroll, and without WebGL a static ocean backdrop takes its place.
- **Voyage chart**: the route as an interactive map (Scene 02, plus the pill at the bottom of the screen and a vertical rail on narrower screens) that jumps to any harbour.
- **Technology Citadel**: the eight domains as towers; hovering one lights its tower in the 3D citadel. Click one to step inside and see its stack.
- **Events Grand Prix**: Byte moors the ship, takes the wheel of an F1 car and drives a 3D lap, with every club event as a checkpoint. Hover a checkpoint on the HUD for a preview, click to jump to it.
- **The Council** (team), with three views:
  - **Architecture**: the camera of the same 3D world tours the citadel; pick a department to light its part of the building (spire, towers, hall, harbour) and see who works there.
  - **Gallery**: every member as a floating 3D glass card, by core team, executives and members, with department filters; drag to orbit, click to flip, arrow keys to move. Phones and tablets get a swipe stack, reduced motion a static grid.
  - **Directory**: search, group tabs, every past session and the full profile with achievements.
- **History**, **Leaderboard**, a `Ctrl K` command palette, and two themes (Night and Dusk).
- **Admin panel** at `/admin` for editing members, events, achievements and photos.

## Tech

Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS v4, Motion, GSAP + ScrollTrigger, React Three Fiber + drei (three.js) and Lenis smooth scroll. Type: Syne, Space Grotesk and Manrope. Content and photos are stored in Vercel Blob.

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Without any environment variables the site shows the built-in seed content, and the admin panel can't save changes.

## Backend

There's no separate server: the backend runs as part of the Next.js app on Vercel.

| Piece | Where | What it does |
| --- | --- | --- |
| Content store | `src/lib/content/` | Reads and writes the site content (JSON) in Vercel Blob. Falls back to the seed data in `src/lib/content/seed.ts` when storage isn't connected. |
| Admin panel | `src/app/admin/` | Passcode login, then forms to edit the content. Saves through server actions. |
| Photo upload | `src/app/api/admin/upload/` | Signs direct browser uploads to Vercel Blob for signed-in admins. |
| Auth | `src/lib/auth.ts` | The passcode is exchanged for a signed, httpOnly session cookie. |

### Environment variables

Copy `.env.example` to `.env.local` for local work. Never commit real values.

| Variable | Needed for | Notes |
| --- | --- | --- |
| `BLOB_READ_WRITE_TOKEN` | Saving content and photos | Added automatically when a Vercel Blob store is connected to the project. |
| `ADMIN_PASSWORD` | Logging in to `/admin` in production | Set it in the Vercel project settings. Until it's set, the production admin panel stays locked. Local dev without it uses the dev-only passcode from `.env.example`. |

## Deploy

The Vercel project is connected to this repository, so every push to `main` deploys to production and every other branch gets a preview URL. You can also deploy by hand with `vercel deploy --prod`.
