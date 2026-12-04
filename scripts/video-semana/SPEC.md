GOAL:    in 14 s the viewer reads where the 6-item basket was cheapest this week (Continente 8,55 €) and that diesel fell 5,4 cênt.; ends wanting to compare their own list at poupejá.com.
OUTPUT:  HyperFrames, 1080 x 1920, 30 fps (Reels / Stories / WhatsApp status)
TIME:    15 s x 30 = 450 frames. No music bed (added in-app by the person); flap clatter + pops only.
LOOK:    ground #f6f5f0 flat; ink #163126; ONE accent #0b6b4f only on the winner (tiles, annotation, chart line, end flaps).
         Medium: a split-flap board (solari). Tiles #163126, 10 px radius, digit #f6f5f0, a 3 px seam #0e2119 across the middle, 0 10 24px rgba(22,49,38,.18) shadow.
         Display Oswald 600, 120–150 px, tracking -1%; tiles Oswald 600 at 78% of tile height; body Inter 700/800 34–48 px. Source lines Inter 500 28 px #5b6b63.
OBJECTS: the board tiles (a price is a row of tiles), the PoupeJá icon (icon-512), a 15-day diesel line drawn as one stroke.
MOTION:  flaps: each char steps ~14 times, cells settle left→right over 55–100% of the flap window; tile scaleY dips to .82 per step.
         enter expo.out 0.45 s; move power3.inOut 0.5 s (row reorder); line draw power2.out 1.1 s. Staggers 5 frames.
SHOTS:   0–2.8 hook: "Onde ficou mais barato esta semana?" on frame 0 (Oswald 140); a tile row below spins "?,?? €" continuously; sub "Cabaz de 6 básicos" at 0.6.
         2.8–7.4 cabaz: rows Auchan / Continente / Pingo Doce (alphabetical) flap to 9,85 / 8,55 / 8,81 (0.2–1.7); at 2.0 rows reorder to rank (click); 2.6 winner tiles go green (pop); 3.0 "1,30 € menos que no Auchan"; hold.
         7.4–11.6 fuel: "Gasóleo · média no país" flaps 2,054 €/L (0.2–1.4); "▼ 5,4 cênt. numa semana" 1.5; 15-day line draws 1.6–2.7 ending on a dot; 2.8 Gasolina 95 1,876 €/L ▼ 3,3 cênt. row; hold.
         11.6–14 end: icon drops in 0.1; tiles flap "POUPEJÁ.COM" 0.3–1.3 (green); "Compara a tua lista." 1.2; "Grátis e sem conta." 1.4; hold.
DATA:    Barómetro 3 dez. 2026 (lojas online): Continente 8,55 · Pingo Doce 8,81 · Auchan 9,85 (leite, ovos, pão de forma, arroz, massa, café).
         DGEG médias do país: Gasóleo 2,054 (3 dez.) vs 2,108 (26 nov.) = −5,4 cênt.; Gasolina 95 1,876 vs 1,909 = −3,3 cênt.; série gasóleo 19 nov.–3 dez.
BANNED:  dark void, glow, gradients, glass, pills, KPI card grid, everything counting at once, serif display, mono caps labels, logo in corner, everything fading up, text moving while read, store logos redrawn.
QA:      0.0 (hook reads), 4.6 (rows ranked), 6.0 (annotation), 10.2 (line + both fuels), 13.5 (end card)
