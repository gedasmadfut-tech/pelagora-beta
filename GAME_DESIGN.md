# PELAGORA — Game Design Document (v0.2)

*A city-builder and economy game inspired by the Anno 1800 loop, set on a drowned future Earth. Pure economy and diplomacy, no combat. Built for the browser with Three.js.*

---

## 1. Pitch

It's 2140. The seas rose eleven meters, and the old coastlines are gone. What's left of humanity lives on **floating arcologies, rigs and reef platforms** spread across a flooded archipelago. You lead a young collective. Starting from one salvaged barge, you grow a glittering sea-city by building production chains, keeping your citizens content, and outmaneuvering rival collectives through trade, contracts and votes on the Ocean Council.

**The feel to keep from Anno:** calm, satisfying, "watch the machine hum." Lots of little moving parts: cargo drones, hover-ferries and lights coming on at dusk. You spend your time solving logistics puzzles, not reacting to stress.

**What's new:** the ocean itself is a living system. Your industry affects **Ocean Health**, which feeds back into your yields. Storms are seasonal events you prepare for, not punishments.

---

## 2. Anno 1800 → PELAGORA mapping

| Anno 1800 | PELAGORA | Notes |
|---|---|---|
| Islands | **Platforms**: shallow banks and drowned-city ruins you anchor onto | Hand-crafted maps. Each platform has a buildable footprint on a square grid and its own deposits. |
| Island fertilities | **Deposits & currents**: kelp beds, vent heat, silica shoals, ruin salvage | Pushes you to expand and trade |
| Old World / New World | **The Shallows** (temperate) / **Ember Reach** (equatorial vent zone) | Ember Reach unlocks in mid-game |
| Arctic / Enbesa (DLC) | **Glass Shelf** (polar, endgame) | Post-launch stretch goal |
| Roads | **Walkways**, later **Maglev** (speed boost) | Buildings must connect to a Logistics Hub |
| Warehouse | **Logistics Hub**: drone radius, storage | Upgrades extend the radius |
| Ships & trade routes | **Hover-freighters** (sea) and **Cargo airships** (late, fast, low capacity) | Route editor like Anno's |
| Gold | **Credits** | Taxes, upkeep, trade |
| Influence | **Mandate** (public trust) | Caps platforms, freighters, Council votes |
| Workforce | **Workforce**, unchanged | Factories need specific tiers |
| Electricity | **Power grid**: tidal, solar, later fusion | Boosts productivity, required by late chains |
| Pollution / health | **Ocean Health**, regional | Affects kelp, fish and the reputation of luxury goods |
| Fires, riots, illness | **Storm damage, blackouts, unrest** | Countered by service buildings |
| Newspaper | **The Feed**: a daily news ticker you can spend Mandate to slant | Flavor plus small buffs |
| Items & Trade Union | **Modules** in a **Systems Lab** | Socketed buffs in a radius |
| Expeditions | **Deep Dives**: submersible missions into drowned cities | Text-choice events that return modules and experts |
| Zoo / Museum | **Archive of the Old World**: recovered artifacts | Attractiveness and tourism |
| Tourism | **Skyline Tourism**, late | Income from attractiveness |

---

## 3. Population tiers

### The Shallows (main line)

| # | Tier | Subtitle | Who they are |
|---|---|---|---|
| 1 | **Settlers** | *The foundation of civilization* | People establishing their lives in the settlement |
| 2 | **Operators** | *The industrial workforce* | Skilled workers keeping the settlement running |
| 3 | **Specialists** | *The technical backbone* | Scientists, engineers and skilled professionals |
| 4 | **Visionaries** | *The architects of progress* | The people shaping the future of civilization |
| 5 | **Ascendants** | *The pinnacle of society* | The wealthiest and most influential citizens |

| # | Tier | Basic needs (unlock the next tier) | Luxury needs (income + happiness) | Works in |
|---|---|---|---|---|
| 1 | **Settlers** | Fresh Water, Nutrient Bars, Commons Hall | Kelp Tea | Dredges, kelp farms, desalinators |
| 2 | **Operators** | + Workwear, Med Bay, Protein Fillets | Synth-Ale, Net Relay | Recyclers, foundries |
| 3 | **Specialists** | + Bioplastic Goods, Power, Smart Glass | Holo-Shows, Personal Drones | Chip fabs, assembly lines |
| 4 | **Visionaries** | + Microchips, Transit Hub, Climate Pods | Heirloom Coffee*, Neural Bands | Fusion and high-tech plants |
| 5 | **Ascendants** | + Data Vaults, Living Art, Sky Gardens | Real Wood Furniture*, Orbital Tickets | (none: they bring Mandate, tourism and tax) |

\* Imported from Ember Reach, which keeps the two regions dependent on each other.

### Ember Reach (second population)

| # | Tier | Needs | Works in |
|---|---|---|---|
| 1 | **Reefborn** | Water, Coral Bread, Prayer Spires | Plantations, vent taps |
| 2 | **Ventkeepers** | + Cooling Suits, Sea-Rum, Clinics | Geothermal refineries, rare-earth sifters |

**Rule (same as Anno):** a house upgrades only when 100% of its basic needs are met. Partially met needs let it hold its tier but not upgrade.

---

## 4. Production chains (draft)

Each building has a **cycle time** and a **workforce cost**. Getting the ratios right is the core puzzle. The ratios below are starting targets for balancing.

**Tier 1, Settlers**
- Desalinator → **Fresh Water** (1:1, no input)
- Kelp Farm ×2 → Nutrient Press → **Nutrient Bars**
- Kelp Farm → Tea Dryer → **Kelp Tea**
- Salvage Dredge → **Scrap** (construction material)

**Tier 2, Operators**
- Scrap → Recycler → **Alloy Plates** (construction)
- Fish Pen ×2 → Fillet Plant → **Protein Fillets**
- Algae Pond → Fiber Mill → Tailor Shop → **Workwear**
- Kelp Farm + Fresh Water → Brewery → **Synth-Ale**

**Tier 3, Specialists**
- Algae Pond → Bioplastic Reactor → Moulding Works → **Bioplastic Goods**
- Silica Dredge (needs a silica shoal deposit) → Glassworks + Power → **Smart Glass**
- Tidal Generator / Solar Array → **Power** (grid radius, not a good)
- Bioplastic + Microchip → Drone Assembly → **Personal Drones**

**Tier 4, Visionaries**
- Silica → Wafer Plant + **Rare Earths (Ember Reach)** → Chip Fab → **Microchips**
- Deuterium Extractor → Fusion Cell Plant → **Fusion Cells** (late power, huge radius)
- Heirloom Coffee (Ember Reach) → Roastery → **Heirloom Coffee**

**Tier 5, Ascendants**: long chains of three or more steps that span both regions (Neural Bands, Living Art, Orbital Tickets).

**Construction materials:** Scrap → Alloy Plates → Smart Glass → Composite Frames. They gate building at each tier, like Anno's timber, bricks, steel beams and windows.

### As built in M3

- **Fertilities:** each island lists what grows there (Halcyon Bank: Kelp, Fish). Kelp Farms must also touch open water. Fish Pens can stand anywhere on a fish island.
- **Operators chains:** Fish Pen ×2 → Fillet Plant → Protein Fillets. Algae Pond → Fiber Mill → Tailor Shop → Workwear (1:1:1). Kelp + Fresh Water → Brewery → Synth-Ale (luxury). Scrap → Recycler → Alloy Plates (1 Scrap per Alloy).
- **Specialists chains:** Silica Dredge → Glassworks (needs power) → Smart Glass. Algae → Bioplastic Reactor → Moulding Works → Bioplastic Goods.
- **Specialists' needs:** Fresh Water, Protein Fillets, Workwear, Med Bay, Power and Bioplastic Goods, Smart Glass; Synth-Ale as luxury. They no longer need Nutrient Bars or the Commons Hall.
- **Materials:** Settler buildings cost credits only. Operator buildings also cost Scrap, and Specialist buildings cost Alloy Plates. Upgrades cost 2 Scrap (to Operators) or 2 Alloy (to Specialists). Demolishing refunds half of both.
- **Unlocks:** a tier's buildings unlock with its first resident, and stay unlocked.
- **Power:** Solar Array (radius 8) and Tidal Generator (radius 13, at the water's edge). Powered production runs 50% faster. Power is a Specialist need.
- **Pause:** any producer can be paused. It frees its workers and costs half upkeep.
- **Safe upgrades:** "Upgrade all" stops before a tier runs short of workers.
- **Pacing target (from playtests):** Operators at about 12 game minutes, Specialists at about 70, and 150 Specialists at about 90.

### As built in M4

- **Two regions on one map:** The Shallows (west) and Ember Reach (east), each with its own camera bounds. Switch with the buttons in the top bar. Ember Reach opens with your first Specialists.
- **Ember Reach islands:** Cinder Atoll (Coral, Saltcane, vents), Ashfall Key (Coffee, Rare Earths, vents) and Kettle Rock (Coral, Coffee, Rare Earths, vents). Decks are dark basalt with amber edge lights, and vent cones steam offshore.
- **Piers:** a 2×3 quay at the water's edge, connected to a Logistics Hub. It is an island's door to trade.
- **Freighters:** 2,500 credits, 25 upkeep, 3 slots of 25. Each loaded good fills at most one slot, so islands keep a reserve. Sailing uses sea paths that keep clear of the platforms. Between regions a ship sails to the edge of the map, crosses open sea for 60 s, then sails in. A round trip between regions takes about 3 minutes.
- **Route editor (T):** buy and sell ships. Each route is a loop of stops, and each stop has its own Unload and Load goods. Ships unload first, then load.
- **Reefborn (Ember tier 1):** Fresh Water, Coral Bread (Coral Garden → Coral Bakery, 3:2) and the Prayer Spire. Sea-Rum (Saltcane Plot → Rum Distillery) is a luxury. Reefborn buildings cost credits only.
- **Ventkeepers (Ember tier 2):** the upgrade needs 2 Alloy Plates shipped from the Shallows. They also need Cooling Suits (Coolant Gel Pond → Suit Works) and a Clinic. Vent Taps give power.
- **Rare Earth Sifter:** on Rare Earth deposits, worked by Reefborn, so any Ember island can start mining early.
- **Visionaries (Shallows tier 4):** upgrade from Specialists for 1,200 credits, 2 Smart Glass and 2 Alloy. They need Microchips (Silica + Rare Earths → Wafer Plant → Chip Fab, both powered), Climate Pods (Smart Glass + Alloy → Pod Assembly), a Transit Hub and the Specialist basics. Heirloom Coffee from Ember Reach is their luxury.
- **Workforce is per island**, as in Anno: an Ember outpost needs its own houses.
- **Playtest result:** a late Specialists save opened Ember, ran Alloy out and Rare Earths back, reached Ventkeepers and Visionaries, and grew from +700 to about +1,850 credits per minute. Alloy Plates become the main bottleneck, which pushes the player to build more Recyclers.

### As built in M5

- **Ocean Health per region (0–100).** Every working building nudges a target: polluters (Chip Fab −6, Glassworks −4, Wafer Plant −4, dredges, reactors…) and cleaners (Filtration Plant +9, Reef Restorer +5, Kelp Forest +2, kelp, algae and coral farms +1). Target = 80 + effects. Health falls toward it at 1.5 per minute and recovers at 1 per minute. Paused, unconnected or storm-damaged buildings don't count.
- **Effects:** below 60, marine farms (Kelp, Fish, Algae, Coral, Coolant Gel) lose yield, down to 30% at 0. Below 40, residents pay up to 25% less tax. At 80 and above, **Bloom events** can happen (about one per 8 minutes, then a cooldown): marine farms +50% and taxes +10% for 4 minutes, and the sea glows.
- **Visible on the water:** polluted seas turn olive-brown with drifting black slicks; blooms light the water with glowing plankton.
- **Seasons:** a year is 30 game minutes: Calm Season, Trade Winds, Storm Season. Storms begin once you have Operators. The forecast arrives 5 minutes before Storm Season: 2 storms in the first year (the first one weak), then 2–3. A ring on the water shows where the next storm will land.
- **Storms:** 90 seconds of cloud, rain, lightning, rough seas and dim light over a 24-tile circle. Unshielded generators in the path always go down; other buildings are damaged by chance (houses at half the chance). Damaged buildings stop working, and damaged houses pay no tax. Freighters in a storm crawl at 35% speed.
- **Repairs:** 30 seconds after the storm passes, each building repairs for 20% of its build cost plus 1 of each material it was built with. With no stockpile, repairs wait. This is why you stockpile Alloy and Scrap before Storm Season.
- **Storm Wall** (Operators, both regions, 600 credits): shields everything within 10 tiles.
- **Playtest result:** a Visionaries-era Shallows settles at Ocean Health 48 (marine farms at 86%). A Filtration Plant, a Reef Restorer and two Kelp Forests lift the target to 66. Nine Storm Walls shielded 81 buildings and let 1 be hit. Without walls, a strong storm damages about a third of the buildings in its path.

### Full playtest after M5 (start to Visionaries)

Milestones in a fresh game: Operators at about 8–10 min, Specialists at 52, Ember Reach at 84, Ventkeepers at 109, Visionaries at 151.

Changes from it:
- **Freighters deliver to need:** a ship only loads what the route's unloading stops are short of (up to half their storage). Building materials keep 10 at home. Before, Ember islands hoarded about 150 Alloy and the Shallows couldn't build.
- **Residents leave slowly:** one every 30 s (they move in every 6 s), so a storm or a late freighter doesn't empty the city.
- **Gentler first storms:** storms start at least 15 min after the first Operators. The first season's two storms are weak (10% and 20% damage chance).
- **Desalinator:** a 20 s cycle (was 30 s). A Visionary-era city needed 11 of them.
- **Early taxes:** Settlers 1.6 and Operators 3.0 (were 1.4 and 2.5). Early income roughly doubles, to about +300/min, so the Operators phase isn't a grind.

---

## 5. Systems

### 5.1 Logistics
- Square grid with snap placement, like Anno. Walkways connect buildings to a **Logistics Hub**.
- Hubs send **cargo drones** to collect goods. Throughput depends on distance (visible drone traffic).
- Freighters carry goods between platforms through a **route editor**: stops, load/unload rules and capacity.

### 5.2 Power
- Generators project a power radius. Powered buildings get +50–100% productivity, and some *require* power.
- **Storms** can knock generators offline unless you build Storm Walls nearby.

### 5.3 Ocean Health (the eco twist)
- Each region has an Ocean Health value from 0 to 100.
- Heavy industry, dredging and fusion waste lower it. Reef Restorers, kelp forests and filtration plants raise it.
- Low health cuts kelp and fish yields and adds an unhappiness modifier. High health unlocks **Bloom events** (yield buffs) and tourism.
- This is the counterweight to "just build more factories." It replaces Anno's simple pollution with a system you manage.

### 5.4 Storm Season
- A visible weather forecast with 2–3 storms per in-game year.
- You prepare with Storm Walls, stockpiled materials and paused freighters.
- **No combat:** storms are the main external pressure.

### 5.5 Mandate
- Earned from population size and tier. Spent on: claiming platforms, freighter slots, Council votes, slanting The Feed and Deep Dive crews.

### 5.6 Deep Dives
- Send a submersible into a drowned city: London, Shanghai, Miami Deep and others.
- Text-based event chain where each choice tests crew attributes (Diplomacy, Tech, Nerve).
- Rewards: **Modules** (building buffs), **Experts** (crew members with passive bonuses), Archive artifacts.

### 5.7 Modules
- Socketed into a **Systems Lab** (radius buff) or directly into a factory.
- Examples: "Autonomous Harvesters" (−50% workforce on Kelp Farms), "Overclocked Fabs" (+25% Chip Fab output, −5 Ocean Health).

---

## 6. Diplomacy and rivals (no combat)

### Rival collectives (AI)
Three original AI factions, each with a personality, a voiced portrait and comments on what you do:

- **Halvorsen Deepworks**: a corporate, efficient, cold rival. Wants exclusive trade deals.
- **The Coral Choir**: eco-spiritual. Loves you if Ocean Health is high, sanctions you if it's low.
- **Nine Harbors Syndicate**: opportunistic traders. Cheap goods, unreliable contracts.

### Competitive tools
- **Trade contracts:** fixed-volume deals over time, with penalties for breaking them.
- **Platform bidding:** rivals compete with you for new platforms by bidding Mandate.
- **Market shares:** buy shares in rival platforms. Hold 100% to take one over without violence.
- **Embargoes:** cut trade, which raises their prices and lowers their reputation.

### The Ocean Council
- A periodic vote (each in-game season) on resolutions such as "Dredging tax +20%", "Open shipping lanes" or "Reef protection zone".
- You spend Mandate on votes and lobby rivals through favors and contracts.
- This is the strategic layer that stands in for war.

### Game mode
- **Sandbox only** for now: no win condition. Players set their own goals, and rivals provide the competition.
- Later options: scenario goals (reach N Ascendants, reach top Ocean Health) and a "Council Chair" victory.

---

## 7. Presentation and feel

- **Art direction:** clean, stylized **"solarpunk-noir."** Pale teal water, white composite towers, warm amber lights at night, holographic signage. Readable low-to-mid-poly models.
- **Camera:** Anno-style orbit and zoom, from a strategic overhead view down to street level.
- **Life details:** drones, ferries, kelp swaying, lights switching on at dusk, rain on glass, seabirds.
- **Motion budget (performance first):**
  - **Vehicles and drones** are the main moving life: cargo drones, hover-ferries, freighters and maglev pods. They use instanced meshes, so hundreds cost very little.
  - **People** are a light layer: a few low-poly walkers on walkways, near service buildings and in plazas. Their number scales with population but has a hard cap, and they only appear when the camera is zoomed in.
  - **Level of detail:** when zoomed out, people are hidden, and drones become simple glowing dots.
- **UI:** translucent glass panels with a minimal HUD. Hover a building to see its chain inputs and outputs and its bottleneck (red/green flow arrows).
- **Audio:** ambient electronic score with a layer for each population tier. Ocean ambience, distant foghorns.

---

## 8. Technical plan (browser / Three.js)

### Stack
- **TypeScript + Vite** (fast dev server, hot reload)
- **Three.js** for rendering: instanced meshes for repeated buildings, custom water shader, post-processing (bloom, SSAO-lite)
- **UI:** HTML/CSS overlay (Preact or plain TS). It's easier to build and theme than in-canvas UI.
- **Data:** buildings, goods, tiers and chains live in **JSON data files**, so balancing never needs code changes.
- **Save:** IndexedDB. Export/import as a JSON file.

### Architecture
```
src/
  sim/        # pure, deterministic game simulation (no Three.js)
    economy.ts      # production cycles, storage
    population.ts   # needs, upgrades, workforce
    logistics.ts    # hubs, drones, freighter routes
    ocean.ts        # Ocean Health, storms
    diplomacy.ts    # rivals, contracts, council
  render/     # Three.js: scene, camera, water, instancing, effects
  ui/         # HUD, panels, route editor, tooltips
  data/       # JSON: goods, buildings, tiers, events
    maps/     # hand-crafted map files
  main.ts
```
- **The simulation is separate from rendering.** It runs on a fixed tick (for example 10 Hz) at game speeds of 1x, 2x, 4x and pause. Later it can move into a Web Worker for big cities.
- **Deterministic sim:** makes saves, debugging and balancing tests easy. Headless tests run the economy for 1,000 ticks and check the ratios.

### Art pipeline
1. **Phase 1:** procedural placeholder geometry (boxes, cylinders and glass) with a strong color language.
2. **Phase 2:** hand-made low-poly GLTF models. These can be built in Blender, and I have Blender tools available.
3. Shared material library: composite white, teal glass, amber emissive, rust-scrap.

---

## 9. Roadmap

| Milestone | Goal | Done when |
|---|---|---|
| **M0** | Design doc (this) | You approve it, with tweaks |
| **M1: Tech prototype** (done) | Ocean, camera, grid, place/delete buildings, walkways | You can lay out a small platform that looks good |
| **M2: Economy core** (done) | Goods, storage, production cycles, Logistics Hub, Tier 1 needs and taxes | Settlers upgrade once their needs are met. Credits flow. |
| **M3: Tiers 1–3** (done) | Operators and Specialists, workforce, power grid, construction materials | A 3-tier city that you have to balance |
| **M4: Second region** (done) | Ember Reach, freighters, route editor, cross-region goods | Visionaries need Ember goods, and trade routes work |
| **M5: Ocean and storms** (done) | Ocean Health, storm season, Storm Walls, Bloom events | Industry has visible ecological consequences |
| **M6: Diplomacy** | 3 AI rivals, contracts, shares, Ocean Council | You can win a platform or a vote against an AI |
| **M7: Deep Dives and Modules** | Expedition events, Systems Lab | Item-driven optimization exists |
| **M8: Polish** | Art pass, audio, save/load, tutorial, balancing | Playable start to Ascendants |

**Recommended next step:** start M1. It's the fastest way to *feel* whether the world works.

---

## 10. Decisions

1. **Name:** PELAGORA.
2. **Maps:** hand-crafted. Each map is a JSON file listing platforms, deposits, currents and rival start positions. A simple in-browser map editor comes after M2.
3. **Grid:** square, like Anno.
4. **Citizens:** performance first. Vehicles and drones carry most of the motion. A small number of people walk around to keep it lively (see Section 7).
5. **Game mode:** sandbox only for now. Campaign and scenarios may come later.

---

## M6 as built: Diplomacy

- **Mandate** comes from your population (more per resident in higher tiers) and shows in the finance bar. You spend it on claims, auction bids, Council votes and lobbying.
- **Platforms have owners.** You start with Halcyon Bank and Cinder Atoll. You can claim an unclaimed platform for Mandate, and each claim costs more than the last. You can't build or lay walkways on a platform you don't own. Older saves keep every platform they had already built on.
- **Rivals:** Halvorsen Deepworks (Ironkeel Rig), the Coral Choir (Canticle Reef) and the Nine Harbors Syndicate (Ninefold Quay).
  - Each has a home platform with a generated town and a banner in its colour.
  - Each has a portrait medallion and spoken lines, read aloud with system voices. Voices can be turned off in Settings.
  - Their attitude drifts toward their nature, and the Choir's follows Ocean Health. They sanction you if Ocean Health drops below 45.
- **Auctions:** every 5 minutes, a rival bids for an unclaimed platform. The highest Mandate bid wins, and late bids extend the timer. If a rival wins, it builds an outpost there.
- **Contracts:** rivals offer to buy goods you produce or sell you goods you're short of. A contract delivers steadily over 6 minutes.
  - If you miss your side of the deal, you pay a penalty and the rival's attitude drops.
  - Halvorsen offers exclusive deals. Nine Harbors deliveries sometimes slip.
- **Shares:** each rival platform has 5 shares, and they pay dividends.
  - Buy all 5 shares of an outpost and you take it over, buildings included.
  - On a home platform, only 3 shares are for sale.
- **Embargo:** cancels trade with a rival. Their shares get 25% cheaper and they lose a Council vote, but their attitude drops.
- **Ocean Council:** one vote each season, picked from 6 resolutions. A resolution that passes holds for the next season.
  - The resolutions are Dredging Tax, Open Shipping Lanes, Reef Protection Zone, Free Port Accord, Platform Moratorium and Housing Bond.
  - You pick a side, buy extra votes and lobby rivals. Rivals with no fixed view on a resolution follow their attitude toward you.
- Code: `src/data/diplomacy.ts`, `src/sim/diplomacy.ts`, `src/render/rivals.ts`, `src/ui/diplomacyPanel.ts`. The Diplomacy drawer opens with **P**.

## Rebalance after M6 (bigger sector)

- **Map scaled 1.5x:** every platform has about 2.25x the area (Halcyon Bank ~2,400 tiles, was ~1,060). Terrain, scenery and camera zoom-out scale to match. Saves use a new key (`pelagora.m7.layout`), since old layouts don't fit the new map.
- **Logistics for the bigger islands:** 4 drones per hub (was 3) at speed 13 (was 10). Coast-bound Kelp Farms were stalling on "waiting for a drone".
- **Rivals build wide, not fast:** towns get a street grid, so a home island holds ~300–350 buildings (was ~80). Tiers come at 45 / 120 / 230 buildings (was 20 / 46 / 78), base pace 1.9 buildings per minute, outposts up to 45 buildings. Residents per rival house: 10 / 16 / 24 / 32. The Sector Charter needs 3,000 residents (was 1,500).
- **Rival towns are baked** into one mesh per material in chunks of 10 buildings, for performance.
- **Night lighting:** emissive glow 0.8 by day to 1.5 at night (was up to 5), with light bloom.
- **Audio:** recorded leader voices in `public/voices`, and a quiet gong when a storm strikes (`src/ui/sfx.ts`).
- **Bot playtest** (`src/dev/bot.ts`, dev builds only: `?slot=bot`, then `bot.play(60)`): Operators at minute 3, Specialists at 26, Visionaries at 92 (Shallows only). At minute 150, rivals have ~140–170 buildings each and house Specialists.

## M7: Ships at sea, treaties, and the gilded HUD

**Shipping you can see**
- Freighters stay visible the whole way: crossing between regions is a 30 s sail across the strait (was 60 s hidden).
- Ships load up to 80% of what a stop's storage can take (was half), so they rarely sail empty.

**Rival freighters** (`src/sim/rivalFleet.ts`)
- Every trade with a rival travels by ship. A contract sends a freighter from their port to your Pier about every 90 s. Each visit moves a third of the deal.
- Offers only target islands with a connected Pier. Without one, you get a single reminder.
- Rivals run 1–4 coastal ships between their own islands, depending on town size.
- Nine Harbors' unreliability is now a 20% chance per visit, halved under a Trade Pact.

**Treaties**
- **Trade Pact:** 40 Mandate, relationship 15 or better.
  - Their traders call at your piers every ~3.5 min, buying your surplus and selling your worst shortage.
  - Their contracts pay 15% more.
- **Alliance:** 120 Mandate, relationship 50 or better, after a Pact.
  - Gives a perk:
    - Halvorsen: −20% industry upkeep.
    - Choir: +10 Ocean Health and +15% marine farms.
    - Harbors: +25% freighter speed and +15% trader prices.
  - Allies always vote with you and send +1 Mandate a minute.
- Treaties break when relations fall below −10 (Pact) or 20 (Alliance), or under an embargo or sanctions.

**Pressure both ways**
- **Requests:** every ~7 min a rival asks for a good you stock.
  - Sending it gives credits, 8 Mandate and +15 relationship.
  - Ignoring it costs 6 relationship; refusing costs 4.
- **Hostile rivals (−50 or worse)** act against you every ~5 min:
  - Halvorsen raise your industry upkeep 20%.
  - The Choir cut marine farm yields 20%.
  - Harbors crews skim half a freighter's cargo, or up to 3% of your credits.
  - Hostile rivals also bid 30% harder at auctions.
- Offer prices follow relationship: about ±20% between Hostile and Allied.

**UI**
- Gilded panel frames with corner flourishes.
- A parchment logbook header on Goals.
- A large framed leader dialogue card.
- An "In effect" list on the Politics overview.
- Treaty ladder and requests on leader cards.
- Freighter status on each contract.
- Station cards on trade routes.
- A ship toolbar under the sector chart (All / Idle / On routes / Rival traffic; click to follow).
- The minimap now covers the whole enlarged sector and marks every ship.

**Portraits** are redrawn by `scripts/gen-portraits.py`: painted-style SVGs with modelled faces, hair, costume and backgrounds. A PNG named in `public/portraits/manifest.json` replaces them without code changes.

## M8: Speed and a quieter HUD

**Performance**
- `src/render/baker.ts` merges building meshes. Plain materials become vertex colours sharing one material per roughness/metalness bucket, so a block draws in a few calls.
- `src/render/cityBaker.ts` bakes the player's city in 12×12-cell chunks. It unbakes on any change and re-bakes after a 1 s settle. Near the camera, animated parts stay live; far chunks freeze them.
- Rival towns use the same baker (20-building chunks; a partial last chunk bakes once growth pauses).
- Kelp and other swaying plants sway in the vertex shader (`swayMat`), so they merge too.
- Pixel ratio is capped at 1.5 (High) and 1.1 (Balanced). Dynamic resolution drops to 60% when frames run long and recovers when there's headroom.
- Result in the playtest city: about 11,500 → 1,500 draw calls, and 17 → 60+ fps.

**HUD**
- Slimmer bars, tiles and type. Fainter frame ornament.
- The sector chart is small in the bottom-right, with ship tabs that open a list on click. The legend is gone.
- Status badges are smaller. Zoomed out, only real problems show.
- **Rival leaders** are portraits on the right edge, ringed by mood, with a badge when they want something. Clicking one opens a short conversation:
  - their mood in plain words and what they value
  - deals and requests, each with Deal or No buttons
  - the next agreement with one sentence on what it gives
  - gift, talk and embargo
- The Politics drawer is now "Diplomacy" (Council, islands, the race).
- Custom cursors in `public/cursors/`: pointer, button pointer, build, demolish, pan.

## M9: The pelagic-future redesign, up for review

- **New models** for all 48 buildings are in `src/models/v2shallows.ts` and `src/models/v2ember.ts`. Their shared parts are in `src/models/future.ts`:
  - chamfered plinths, soft composite shells and ribbon glazing
  - vertical fins and capsule tanks
  - thin dim light lines in each building's accent, and turning halos on landmark buildings
  - Ember Reach uses basalt, sand-clay and copper with the same shapes
  - Footprints and upgrade stages are unchanged. The set is about 30% fewer meshes and 60% fewer triangles than the old one.
- **Badge icons** (`badgeIconSvg` in `src/ui/buildingIcons.ts`):
  - Every building uses the same round brass medallion with a deep enamel field.
  - A thin inner ring shows the category colour.
  - An ivory pictogram sits in the middle.
  - The misleading symbols were redrawn: hub, press, dredge, fillet, fibre mill, pod assembly and reef hut.
- **Review page**: `review.html` on the dev server.
  - Each card shows the old and new version with Keep old / Use new. "Rotate & compare" opens both side by side, animated, at every stage.
  - Decisions save to `src/data/approvals.json`. The game uses a new model or icon only once it is approved. Anything not reviewed, or kept, stays old.
- **Detail pass** (`src/models/detail.ts`) runs on every new model and keeps the forms minimal while adding detail:
  - light window frames with cross-bars, plus warm lit rooms behind some panes
  - panel joints on walls and slab edges where floors stack
  - parapets and rooftop plant: units, vents and skylights
  - ribs and rings on domes, and bands on big cylinders
  - paving joints, and up to five pieces of street furniture per plinth (lamps, benches, planters, trees, totems, crates)
- Shared parts are richer too:
  - Doors have a frame, a canopy, wall lights and a step.
  - Tanks have weld rings, a ladder and a valve.
- Shell corners are capped at a crisp 7 cm radius.
- The review page's rotate view can show both versions, only the current one, or only the new one.
- **Buildings in the game:** 36 of the 48 new models are approved and live. Sifter, kelp farm, dredge, fillet, storm wall, reef restorer, solar, silica dredge, Visionary spire, wafer plant, reef hut and prayer spire keep their old look.
- **Icons, round 2.** The flat badge set was dropped. Both new options reuse the enamel-and-metal rendering of the originals (era metals, bevels, two-metal symbols) and add:
  - an engraved pattern behind the symbol: waves for sea life, rays for power and services, a blueprint grid for industry, stars for homes, and harbour rings
  - a soft gloss on the enamel
  - **Crest:** the frame fits what the building is. Sea life gets a kelp wreath, machines a gear, power a hex, homes a shell, services a shield, works a riveted plate, the harbour a rope ring.
  - **Porthole:** the same rendering in one nautical frame, with a cast rim, eight bolts and a stepped bezel.
  - The review page offers Current / Crest / Porthole per icon. `approvals.json` stores `no`, `a` or `b`.

## M10: Playtest and balance pass

The dev-only try-hard bot (`window.hard`, `src/dev/hardbot.ts`) plays a full game, minute by minute. It runs Halcyon (through `bot`), claims islands, settles Ember Reach, sets up freighter routes, takes contracts, fills rival requests, signs treaties, sends gifts, votes in the Council, bids in auctions and buys shares or takes over islands.

Changes:
- **Sector Charter now needs 400 Visionary residents** (`CHARTER_VISIONARIES`), not just one Visionary house. Before this, the race could be won with cheap Ember huts, skipping Microchips and the whole late game. Standings count the last tier step by Visionaries reached.
- **Rare Earth Sifter opens with Reefborn** (Ember tier 1), not Ventkeepers. Microchips had sat behind four chained tiers.
- **Upgrades accept 88% supply of each basic good** (`UPGRADE_SUPPLY`) instead of a hard 95% cliff, where a city at 94% never climbed.
- **Rivals build faster:** `RIVAL_BUILD_RATE` went from 1.9 to 2.5, so rivals finish around minute 105–115 and stay real pressure.

Measured pace (try-hard bot):
- Operators at minute 3, Specialists at 26–41, Visionaries at 43–58, Ember Reach at about 50–60.
- Under the old rule, the bot won the Charter at about minute 100.
- With the new rule, a strong player should land at about 80–95 minutes, and a casual player loses to rivals at about 110–150.
