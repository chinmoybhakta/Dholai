# Dholai • Rooftop Rumble

## Change a fighter

Open fighters/roster.json to find a folder. Keep folder spelling and capitalization consistent. Update bangla and the five dialouge captions there. Replace the following originals in fighters/<folder>/.

- img/img_face.png is the face. Use a square PNG with transparency or a uniform background.
- dialouge/ holds entry.wav, attack.wav, special_power.wav, victory.wav and defeat.wav. The spelling matches the supplied ZIP.
- entry/effect.wav and special_power/effect.wav are mixed with voice playback.
- clothing.txt, fight_style.txt, entry/style.txt and special_power/style.txt supply the profile descriptions. Separate the power name from its description with •.
- combat.json determines the actual jab damage, recovery in seconds, colors, special move, special damage and cooldown. Choose an existing move from wave, dash, echo, shield, canal, pull, cards, rings, pulse, counter, reflect, charge or decoy. New behaviors require updates in worker/index.js. Descriptions do not generate costumes or animations.

## Build and preview

Use Node 24, Python 3, Bash, ImageMagick convert and FFmpeg. Run these commands from the project root.

    bash scripts/build.sh
    node test.mjs
    node dev.mjs --port 5173

Visit http://localhost:5173/. Local room data resets on server restart. Rebuild and restart after edits. Publish a rebuilt Worker with DB bound to a shared D1 database and apply the ordered SQL migrations once. Never edit dist directly. The build generates versioned compressed media and retains PNG and WAV originals.

## Limits

The Worker sets concurrent to 50 including waiting lobbies and keyboard rooms. Server time uses Bangladesh midnight. Each accepted start consumes a permit even if interrupted. Empty rooms take no daily permits. Before each accepted start or rematch, a live room with less than 169 seconds remaining renews to five minutes. This reserves 120 seconds of fighting, a five-second introduction, 42 seconds for special moves and two seconds for delivery. Expired rooms stay closed. Expired rows are ineligible immediately and swept at the next creation. The server cannot control modified peer software outside this service. The existing database relay can exhaust provider quotas before 10,000 starts. No paid TURN relay is configured.

## Portrait fit

Each combat.json contains a head object. The original portrait uses a 180 × 180 drawing grid. Set x and y to the center of the jaw where it meets the neck. Width controls overall portrait size in game units. The SVG mask path crops the old shoulders around the jaw, scarf or beard. Skin sets the neck color. Gallery cards always show the full original portrait. Rebuild after changes.

## Outfits and movement

Every fighter has a body and strike section in combat.json. Fabric and sleeve are colors. Cut selects a garment pattern, width and height scale the build, and stance is the resting distance from center to each foot. The PNG provides the face, eyewear, hair and headwear. Keep the style description and combat settings in sync when editing.

Strike duration and beat times use seconds. Each beat is a pair of time and pose name. Keep times increasing, positive and below duration. The supported poses are straight, palm, chop, rise, low, upper, cross, hook, press and elbow. The total jab damage is divided between beats. Special footwork, guarding and kicks depend on the move in combat.json.

Drag the left stick sideways to move. Push up to jump and down to crouch. Diagonals combine movement with jumping or crouching. The right cluster supports simultaneous touches. Hold Guard to block. The keyboard shortcuts in Help still work.


## Guard height

Standing guard stops standing jabs and kicks. Hold down and Guard to block crouching jabs and kicks. A mismatch deals the normal damage and disables blocking for 0.55 seconds. Attack stance is fixed when the button is pressed. Guard height is evaluated at impact. Special powers keep their existing defensive rules.


## Arena and special moves

Select Arena from the home screen before hosting. The host sets the stage for both players. All three new scenes are stylized interpretations drawn in Canvas and cached until a resize or location change. Mobile portrait mode asks players to rotate. Screen locking depends on browser support. Turning the phone mid-match does not pause online gameplay.

Special moves pause the fight clock and opponent for 0.86 seconds, or 1.28 seconds for Power Bank. An ordinary guard drops and any pending opponent attack is cancelled. Existing shields and evasive positions still count. The five-minute room clock runs in real time.
