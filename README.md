# The Philly Hustle — Phil's Cheesesteaks & More

**Subtitle:** *Phil's Cheesesteaks & More — From Grill to Empire*  
**Studio:** Chaotically Organized AI (COAI)  
**Inspired by:** Phil's Cheesesteaks & More (`1112 19th St, Downtown Bakersfield, CA`) — [bakersfieldcheesesteak.com](https://bakersfieldcheesesteak.com/)

## Overview
**The Philly Hustle** is a browser-based 2D restaurant management and business simulation game built with **TypeScript, Phaser 3, React, and Vite**. Players run Phil's Cheesesteaks & More in a lively, animated 2D three-quarter-view restaurant—taking orders at the register, searing ribeye on the flat-top grill, choosing authentic **Philly Cheez Whiz** vs **White American**, pulling crispy fries and onion rings from the fryer, managing staff, navigating *"A Day in Phil's Shoes"* events, and reconciling daily Profit & Loss statements.

## Authentic Restaurant Data vs. Provisional Content
- **Verified from `bakersfieldcheesesteak.com`:**
  - Storefront address (`1112 19th St, Downtown Bakersfield, CA`), phones (`(661) 323-1084` / `(661) 372-3640`), operating hours (`Mon–Fri 10:30 AM – 3:00 PM`, `Sat 10:30 AM – 2:00 PM`), North Philly origins, portable food trailer history, and historic *Burger Hut (Est. 1978)* location story.
  - Authentic menu items & in-store prices: *Philly Cheesesteak* ($11.99), *Cheesesteak Whiz* ($11.99), *Chop Cheese Whiz Philly* ($11.99), *Pizza Steak* ($11.99), *BBQ Onion Ring Cheesesteak* ($12.00), *Loaded Fries Cheesesteak* ($12.00), *Cold Cheesesteak Hoagie* ($11.99), *Regular Fries* ($4.00), *Large Fries* ($6.00), *Onion Rings* ($4.99), *Chicken Tenders* ($5.99), *Chicken Strip Basket* ($10.15), *Steak Loaded Fries* ($12.00).
- **Provisional / Fictional Gameplay Values:**
  - *Burger Hut Cheeseburger* ($9.99) and *Fountain Drink* ($2.75) prices are marked `isAuthenticPrice: false` in `src/config/menu.json`.
  - Wholesale ingredient costs, supplier pricing, rent/utilities, wages, customer archetypes, and *Beat Real Phil* benchmarks are fictional game-balance values.
  - Real-world coupon/reward redemption is disabled (`realRewardsEnabled: false`) in `src/config/branding.json`.

## Local Development
```bash
npm install
npm run dev
```

## Verification & Testing
```bash
npm run typecheck
npm test
npm run build
```

## GitHub & Vercel Deployment
1. Push this isolated repository (`the-philly-hustle`) to GitHub.
2. Import the repository in **Vercel** (`vercel.json` is preconfigured for Vite static SPA output to `dist/`).
3. Build command: `npm run build` • Output directory: `dist`.
4. Never connect or modify the live production restaurant website or POS from this client-only build.
