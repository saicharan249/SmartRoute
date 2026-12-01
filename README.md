# SmartRoute

A student web application demonstrating route planning, simulated traffic weighting and DAA algorithm comparison.

## Requirements
- Node.js 18 or later
- npm
- Optional: MongoDB Atlas account for persistent accounts and synced route history

## Setup
1. Extract the ZIP and open this folder in VS Code.
2. Open a terminal in the project folder.
3. Run `npm install`.
4. Copy `.env.example` to `.env`.
5. Add your MongoDB Atlas connection string and a long random JWT_SECRET to `.env`.
6. Run `npm run dev`.
7. Open http://localhost:3000.

Without `MONGO_URI`, the route planner and algorithm lab still work in guest/demo mode. Account registration and server-side history require MongoDB and JWT_SECRET.

## Test
- Open the planner and search `Chennai Central` to `Marina Beach, Chennai`.
- Select alternative route cards; the corresponding line is emphasized on the map.
- Open DAA Lab and click Run comparison.
- Open History to view saved searches.
- Configure MongoDB to test Register, Login and server-synced history.

## Services and limitations
- Map tiles: OpenStreetMap standard tile service. Follow its tile usage policy; do not bulk download or prefetch tiles.
- Geocoding: public Nominatim. This demo performs one lookup per endpoint search, does not implement autocomplete, and should be used lightly. Public Nominatim is not a production geocoder.
- Routing: public OSRM demo server. It is rate-limited and has no uptime guarantee.
- Traffic: traffic multipliers are simulated examples, not live traffic information.
- This is an educational prototype, not a safety-critical navigation product.

## DAA lab notes
The sample algorithm graph uses non-negative edge weights. Brute force enumerates simple paths. Floyd–Warshall is dynamic programming. Dijkstra is greedy. The divide-and-conquer panel is an illustrative partition demonstration; arbitrary graph partitioning does not by itself preserve globally optimal paths.
