(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const stage = document.querySelector(".stage");
  const overlay = document.getElementById("overlay");
  const playButton = document.getElementById("play-button");
  const playLabel = document.getElementById("play-label");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayCopy = document.getElementById("overlay-copy");
  const overlayKicker = document.getElementById("overlay-kicker");
  const overlayNote = document.getElementById("overlay-note");
  const shardCount = document.getElementById("shard-count");
  const bestCount = document.getElementById("best-count");
  const progressLabel = document.getElementById("progress-label");
  const livesDisplay = document.getElementById("lives");
  const soundButton = document.getElementById("sound-button");
  const worldName = document.getElementById("world-name");
  const zoneToast = document.getElementById("zone-toast");
  const seedLabel = document.getElementById("seed-label");
  const newLevelButton = document.getElementById("new-level-button");
  const characterPicker = document.querySelector(".character-picker");

  const WIDTH = 960;
  const HEIGHT = 540;
  const WORLD_WIDTH = 12050;
  const GRAVITY = 0.62;
  const FLOOR_Y = 472;
  const characters = {
    pip: { name: "Pip", skin: "#efc69a", hood: "#668e61", leaf: "#8fb978", cape: "#e28c66", boots: "#765346", accent: "#d98772", style: "leaf", speed: 4.6, jump: 13.1 },
    fern: { name: "Fern", skin: "#d99c78", hood: "#467b83", leaf: "#83c2b1", cape: "#758fc0", boots: "#514c68", accent: "#f0d47a", style: "twin", speed: 5.1, jump: 12.4 },
    moss: { name: "Moss", skin: "#f0d0a6", hood: "#9b6949", leaf: "#d7a950", cape: "#78966d", boots: "#624e45", accent: "#e58d70", style: "flower", speed: 4.2, jump: 14.0 }
  };

  const biomes = [
    { start: 0, end: 2055, name: "THE WILDFLOWER WAY", top: "#9cd2dc", middle: "#c3e8d8", bottom: "#e5edc7", far: "#a8c9bf", hills: "#86b6ae", near: "#6f9f94", grass: "#729759", dirtTop: "#a87959", dirtMid: "#bd9069", dirtBottom: "#9b7052", trees: "#648d7d" },
    { start: 2055, end: 4040, name: "THE WHISPERING PINES", top: "#83b8bc", middle: "#b2d5c5", bottom: "#d8dfb8", far: "#91b6a6", hills: "#749f91", near: "#597f73", grass: "#567c56", dirtTop: "#725e4c", dirtMid: "#987455", dirtBottom: "#665440", trees: "#476d59" },
    { start: 4040, end: 6330, name: "GLASSWATER CREEK", top: "#83c9d5", middle: "#b9e2d4", bottom: "#e4e6c1", far: "#a4c9bd", hills: "#73aaa4", near: "#578c88", grass: "#648e64", dirtTop: "#8c7557", dirtMid: "#b09a70", dirtBottom: "#76694f", trees: "#648b7a" },
    { start: 6330, end: 8650, name: "THE WINDWORN HEIGHTS", top: "#91bdcf", middle: "#c9d8d0", bottom: "#ead6aa", far: "#b6c4b8", hills: "#9aab9e", near: "#7c9182", grass: "#79885c", dirtTop: "#927958", dirtMid: "#b1956a", dirtBottom: "#75664e", trees: "#738877" },
    { start: 8650, end: WORLD_WIDTH, name: "THE AMBERLEAF TRAIL", top: "#dbad96", middle: "#edc9a7", bottom: "#f0d7ae", far: "#c99b83", hills: "#ad826f", near: "#87675a", grass: "#8c754b", dirtTop: "#92654d", dirtMid: "#b5835c", dirtBottom: "#765340", trees: "#8a6854" }
  ];

  class LevelGenerator {
    constructor(seed, tileSize = 48) {
      this.seed = seed >>> 0 || 1;
      this.tileSize = tileSize;
    }

    random() {
      this.seed = (1664525 * this.seed + 1013904223) >>> 0;
      return this.seed / 0x100000000;
    }

    shuffle(values) {
      for (let i = values.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [values[i], values[j]] = [values[j], values[i]];
      }
      return values;
    }

    generate({ worldWidth, floorY, biomes: regions, platforms: fixedPlatforms, spikes: fixedSpikes }) {
      const columns = Math.ceil(worldWidth / this.tileSize);
      const rows = Math.ceil((floorY + this.tileSize) / this.tileSize);
      const grid = Array.from({ length: rows }, () => Array(columns).fill(null));
      const generatedPlatforms = [];
      const generatedSpikes = [];
      const groundRow = Math.floor(floorY / this.tileSize);
      let lastMushroomColumn = -Infinity;

      for (const ground of fixedPlatforms.filter(platform => platform.y === floorY)) {
        for (let column = Math.ceil(ground.x / this.tileSize); column < (ground.x + ground.w) / this.tileSize; column++) {
          if (column < columns) grid[groundRow][column] = 0;
        }
      }

      for (const region of regions) {
        const firstColumn = Math.ceil((region.start + 180) / this.tileSize);
        const lastColumn = Math.floor((region.end - 220) / this.tileSize);
        const candidates = this.shuffle(Array.from(
          { length: Math.max(0, lastColumn - firstColumn + 1) },
          (_, index) => firstColumn + index
        ));

        for (const type of [2, 1, 1]) {
          let placed = false;
          const heights = this.shuffle([340, 350, 370, 395, 410]);
          for (const column of candidates) {
            const x = column * this.tileSize;
            const width = (type === 2 ? 3 : 2) * this.tileSize;
            if (type === 2 && column - lastMushroomColumn < 5) continue;
            for (const y of heights) {
              const overlaps = [...fixedPlatforms, ...generatedPlatforms].some(platform => platform.y !== floorY &&
                x < platform.x + platform.w + 36 && x + width > platform.x - 36 &&
                Math.abs(y - platform.y) < 70
              );
              if (overlaps) continue;

              const surface = type === 2 ? "mushroom" : "brick";
              generatedPlatforms.push({ x, y, w: width, surface, generated: true });
              const row = Math.floor(y / this.tileSize);
              for (let tile = column; tile < column + width / this.tileSize; tile++) {
                if (grid[row] && tile < columns) grid[row][tile] = type;
              }
              if (type === 2) lastMushroomColumn = column;
              placed = true;
              break;
            }
            if (placed) break;
          }
          if (!placed) continue;
        }

        const groundOptions = fixedPlatforms.filter(platform =>
          platform.y === floorY && platform.x >= region.start && platform.x + platform.w <= region.end
        );
        for (const ground of this.shuffle(groundOptions.slice())) {
          const hazardWidth = this.tileSize;
          const minX = Math.ceil((ground.x + 105) / this.tileSize) * this.tileSize;
          const maxX = Math.floor((ground.x + ground.w - hazardWidth - 105) / this.tileSize) * this.tileSize;
          if (minX > maxX) continue;
          const options = [];
          for (let x = minX; x <= maxX; x += this.tileSize) options.push(x);
          for (const x of this.shuffle(options)) {
            const tooClose = [...fixedSpikes, ...generatedSpikes].some(spike =>
              Math.abs(x - spike.x) < 210
            );
            if (tooClose) continue;
            const column = Math.floor(x / this.tileSize);
            grid[groundRow][column] = 3;
            generatedSpikes.push({ x, y: floorY - 22, w: hazardWidth, generated: true });
            break;
          }
          if (generatedSpikes.some(spike => spike.x >= ground.x && spike.x + spike.w <= ground.x + ground.w)) break;
        }
      }

      return { grid, platforms: generatedPlatforms, spikes: generatedSpikes };
    }
  }

  const platforms = [
    { x: 0, y: FLOOR_Y, w: 720 }, { x: 850, y: FLOOR_Y, w: 490 },
    { x: 1460, y: FLOOR_Y, w: 390 }, { x: 1970, y: FLOOR_Y, w: 620 },
    { x: 2705, y: FLOOR_Y, w: 485 }, { x: 3355, y: FLOOR_Y, w: 540 },
    { x: 4040, y: FLOOR_Y, w: 420 }, { x: 4650, y: FLOOR_Y, w: 390 },
    { x: 5135, y: FLOOR_Y, w: 510 }, { x: 5750, y: FLOOR_Y, w: 400 },
    { x: 6330, y: FLOOR_Y, w: 440 }, { x: 6910, y: FLOOR_Y, w: 390 },
    { x: 7490, y: FLOOR_Y, w: 460 },     { x: 8080, y: FLOOR_Y, w: 420 },
    { x: 8680, y: FLOOR_Y, w: 500 }, { x: 9250, y: FLOOR_Y, w: 440 },
    { x: 9850, y: FLOOR_Y, w: 460 }, { x: 10490, y: FLOOR_Y, w: 420 },
    { x: 11050, y: FLOOR_Y, w: 380 }, { x: 11590, y: FLOOR_Y, w: 460 },
    { x: 225, y: 395, w: 140 }, { x: 460, y: 335, w: 110 },
    { x: 665, y: 285, w: 104 }, { x: 980, y: 405, w: 175 },
    { x: 1180, y: 350, w: 120 }, { x: 1390, y: 300, w: 140 },
    { x: 1650, y: 385, w: 160 }, { x: 1870, y: 325, w: 115 },
    { x: 2140, y: 410, w: 102 }, { x: 2310, y: 355, w: 112 },
    { x: 2505, y: 300, w: 100 }, { x: 2725, y: 350, w: 155 },
    { x: 2995, y: 400, w: 115 }, { x: 3190, y: 330, w: 135 },
    { x: 3445, y: 375, w: 178 }, { x: 3785, y: 305, w: 138 },
    { x: 4100, y: 400, w: 132 }, { x: 4310, y: 330, w: 140 },
    { x: 4540, y: 385, w: 118 }, { x: 4750, y: 295, w: 150 },
    { x: 5010, y: 380, w: 126 }, { x: 5225, y: 315, w: 145 },
    { x: 5460, y: 395, w: 115 }, { x: 5665, y: 285, w: 155 },
    { x: 5930, y: 355, w: 128 }, { x: 6155, y: 310, w: 146 },
    { x: 6460, y: 400, w: 132 }, { x: 6650, y: 350, w: 118 },
    { x: 6840, y: 285, w: 108 }, { x: 7060, y: 340, w: 172 },
    { x: 7330, y: 395, w: 118 }, { x: 7520, y: 360, w: 136 },
    { x: 7750, y: 280, w: 115 }, { x: 7980, y: 350, w: 154 },
    { x: 8250, y: 410, w: 132 }, { x: 8450, y: 335, w: 145 },
    { x: 8740, y: 405, w: 118 }, { x: 8930, y: 350, w: 155 },
    { x: 9190, y: 300, w: 130 }, { x: 9430, y: 385, w: 175 },
    { x: 9710, y: 410, w: 125 }, { x: 9920, y: 345, w: 145 },
    { x: 10165, y: 285, w: 115 }, { x: 10400, y: 370, w: 152 },
    { x: 10680, y: 405, w: 120 }, { x: 10880, y: 340, w: 145 },
    { x: 11120, y: 290, w: 112 }, { x: 11350, y: 360, w: 160 },
    { x: 11630, y: 400, w: 145 }
  ];

  const shardSpots = [
    [267, 352], [319, 352], [371, 352], [550, 287], [601, 287], [655, 435],
    [931, 435], [1052, 353], [1100, 353], [1248, 291], [1304, 435], [1540, 435],
    [1640, 354], [1687, 354], [1840, 287], [1888, 287], [1995, 435],
    [2220, 350], [2260, 350], [2450, 295], [2498, 295], [2680, 435],
    [2960, 333], [3020, 333], [3200, 278], [3250, 278], [3510, 327],
    [3870, 288], [3920, 288], [4140, 435], [4230, 350], [4280, 350],
    [4430, 294], [4480, 294], [4780, 435], [4960, 282], [5020, 282],
    [5280, 340], [5330, 340], [5530, 272], [5580, 272], [5860, 435],
    [6015, 282], [6065, 282], [6220, 435], [6500, 357], [6550, 357],
    [6735, 300], [6780, 300], [6930, 250], [6970, 250], [7190, 435],
    [7410, 285], [7460, 285], [7650, 340], [7700, 340], [7890, 270],
    [7945, 270], [8190, 435], [8405, 280], [8450, 280], [8710, 435],
    [8800, 330], [8850, 330], [9020, 284], [9070, 284], [9400, 435],
    [9570, 265], [9620, 265], [9880, 329], [9930, 329], [10200, 280],
    [10250, 280], [10530, 435], [10750, 285], [10800, 285], [11150, 322],
    [11200, 322], [11370, 265], [11420, 265], [11700, 330], [11750, 330],
    [11920, 435]
  ].map(([x, y], i) => ({ x, y, collected: false, phase: i * .72 }));

  const spikes = [
    { x: 670, y: FLOOR_Y - 22, w: 42 }, { x: 1108, y: FLOOR_Y - 22, w: 54 },
    { x: 1750, y: FLOOR_Y - 22, w: 42 }, { x: 2480, y: FLOOR_Y - 22, w: 42 },
    { x: 3120, y: FLOOR_Y - 22, w: 48 }, { x: 3760, y: FLOOR_Y - 22, w: 42 },
    { x: 4400, y: FLOOR_Y - 22, w: 42 }, { x: 4880, y: FLOOR_Y - 22, w: 54 },
    { x: 5860, y: FLOOR_Y - 22, w: 42 }, { x: 6700, y: FLOOR_Y - 22, w: 48 },
    { x: 7250, y: FLOOR_Y - 22, w: 42 }, { x: 7890, y: FLOOR_Y - 22, w: 54 },
    { x: 9060, y: FLOOR_Y - 22, w: 42 }, { x: 9620, y: FLOOR_Y - 22, w: 54 },
    { x: 10680, y: FLOOR_Y - 22, w: 42 }, { x: 11380, y: FLOOR_Y - 22, w: 48 }
  ];

  const enemies = [
    { x: 445, y: FLOOR_Y - 25, min: 405, max: 490, vx: 1.05, alive: true },
    { x: 965, y: FLOOR_Y - 25, min: 906, max: 1055, vx: 1.2, alive: true },
    { x: 1725, y: FLOOR_Y - 25, min: 1647, max: 1875, vx: 1.25, alive: true },
    { x: 2150, y: FLOOR_Y - 25, min: 2085, max: 2210, vx: 1.35, alive: true },
    { x: 2770, y: FLOOR_Y - 25, min: 2732, max: 2810, vx: 1.2, alive: true },
    { x: 3490, y: FLOOR_Y - 25, min: 3410, max: 3535, vx: 1.35, alive: true },
    { x: 4220, y: FLOOR_Y - 25, min: 4090, max: 4320, vx: 1.25, alive: true },
    { x: 4820, y: FLOOR_Y - 25, min: 4690, max: 4950, vx: 1.35, alive: true },
    { x: 5380, y: FLOOR_Y - 25, min: 5200, max: 5520, vx: 1.15, alive: true },
    { x: 6060, y: FLOOR_Y - 25, min: 5830, max: 6150, vx: 1.45, alive: true },
    { x: 6600, y: FLOOR_Y - 25, min: 6440, max: 6740, vx: 1.2, alive: true },
    { x: 7180, y: FLOOR_Y - 25, min: 7000, max: 7330, vx: 1.4, alive: true },
    { x: 7730, y: FLOOR_Y - 25, min: 7540, max: 7850, vx: 1.3, alive: true },
    { x: 8420, y: FLOOR_Y - 25, min: 8180, max: 8500, vx: 1.5, alive: true },
    { x: 8860, y: FLOOR_Y - 25, min: 8700, max: 8990, vx: 1.25, alive: true },
    { x: 9460, y: FLOOR_Y - 25, min: 9320, max: 9570, vx: 1.45, alive: true },
    { x: 10080, y: FLOOR_Y - 25, min: 9880, max: 10220, vx: 1.25, alive: true },
    { x: 10810, y: FLOOR_Y - 25, min: 10550, max: 10890, vx: 1.5, alive: true },
    { x: 11700, y: FLOOR_Y - 25, min: 11620, max: 11880, vx: 1.35, alive: true },
    { x: 2500, y: 280, homeX: 2500, homeY: 280, vx: 0, vy: 0, phase: .2, alive: true, kind: "moth" },
    { x: 5450, y: 260, homeX: 5450, homeY: 260, vx: 0, vy: 0, phase: 1.3, alive: true, kind: "moth" },
    { x: 7440, y: 270, homeX: 7440, homeY: 270, vx: 0, vy: 0, phase: 2.4, alive: true, kind: "moth" },
    { x: 9630, y: 250, homeX: 9630, homeY: 250, vx: 0, vy: 0, phase: 3.1, alive: true, kind: "moth" },
    { x: 11280, y: 265, homeX: 11280, homeY: 265, vx: 0, vy: 0, phase: 4.2, alive: true, kind: "moth" }
  ];

  const checkpoints = [
    { x: 2420, active: false },
    { x: 6370, active: false },
    { x: 8720, active: false }
  ];
  function readLevelSeed() {
    const match = window.location.hash.match(/^#seed=(\d+)$/);
    if (match) return Number(match[1]) >>> 0;
    return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  }

  const levelSeed = readLevelSeed();
  seedLabel.textContent = `SEED ${levelSeed}`;
  const generatedLevel = new LevelGenerator(levelSeed).generate({
    worldWidth: WORLD_WIDTH,
    floorY: FLOOR_Y,
    biomes,
    platforms,
    spikes
  });
  platforms.push(...generatedLevel.platforms);
  spikes.push(...generatedLevel.spikes);

  const movingPlatforms = [
    { x: 1880, baseX: 1880, y: 300, w: 118, range: 72, speed: .0015, phase: .2, dx: 0 },
    { x: 3840, baseX: 3840, y: 270, w: 126, range: 58, speed: .0011, phase: 1.7, dx: 0 },
    { x: 6290, baseX: 6290, y: 292, w: 122, range: 82, speed: .0013, phase: 3.1, dx: 0 },
    { x: 8550, baseX: 8550, y: 278, w: 128, range: 68, speed: .0014, phase: 2.4, dx: 0 },
    { x: 10300, baseX: 10300, y: 285, w: 120, range: 76, speed: .0012, phase: 4.4, dx: 0 }
  ];

  const input = { left: false, right: false, jump: false };
  const player = { x: 74, y: FLOOR_Y - 44, w: 30, h: 42, vx: 0, vy: 0, grounded: false, facing: 1, coyote: 0, jumpBuffer: 0, invulnerable: 0, anim: 0, onMovingPlatform: null };
  const particles = [];

  let state = "title";
  let cameraX = 0;
  let collected = 0;
  let lives = 3;
  let elapsed = 0;
  let lastTime = 0;
  let soundOn = false;
  let audioContext = null;
  let best = readBest();
  let selectedCharacter = "pip";
  let currentBiomeIndex = 0;
  let zoneToastUntil = 0;

  function getBiomeAt(x) {
    return biomes.find(biome => x >= biome.start && x < biome.end) || biomes[biomes.length - 1];
  }

  function drawCreek() {
    const water = ctx.createLinearGradient(0, 496, 0, HEIGHT);
    water.addColorStop(0, "#7fc8c8"); water.addColorStop(1, "#488f9f");
    ctx.fillStyle = water;
    ctx.fillRect(4040, 496, 2290, 44);
    ctx.save();
    ctx.beginPath(); ctx.rect(4040, 496, 2290, 44); ctx.clip();
    for (let x = 4040; x < 6330; x += 74) {
      const y = 505 + Math.sin(x * .02 + elapsed * .001) * 5;
      ctx.strokeStyle = x % 2 ? "#d2f3df77" : "#e7f2ce66";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 18, y - 3, x + 37, y); ctx.stroke();
    }
    ctx.restore();
  }

  function chooseCharacter(id) {
    if (!characters[id]) return;
    selectedCharacter = id;
    characterPicker.querySelectorAll(".character-option").forEach(option => {
      const selected = option.dataset.character === id;
      option.classList.toggle("is-selected", selected);
      option.setAttribute("aria-pressed", String(selected));
    });
    const character = characters[id];
    const trait = id === "fern" ? "Quick feet" : id === "moss" ? "Extra-high leaps" : "Balanced adventure";
    overlayCopy.textContent = `${character.name} is ready — ${trait} for a bright new trail.`;
  }

  function readBest() {
    try { return Number(localStorage.getItem("sprout-best") || 0); }
    catch (error) { console.warn("Could not read the saved best score.", error); return 0; }
  }

  function saveBest() {
    if (collected <= best) return;
    best = collected;
    try { localStorage.setItem("sprout-best", String(best)); }
    catch (error) { console.warn("Could not save the best score.", error); }
  }

  function setOverlay(mode) {
    if (mode !== "playing") {
      input.left = false; input.right = false; input.jump = false;
    }
    state = mode;
    stage.classList.add("is-overlay");
    overlay.classList.remove("is-hidden");
    if (mode === "title") {
      characterPicker.hidden = false;
      overlayKicker.textContent = "A LITTLE PLATFORM ADVENTURE";
      overlayTitle.innerHTML = "The meadow<br>is calling.";
      overlayCopy.textContent = `${characters[selectedCharacter].name} is ready for a bright new day, a winding trail, and a little adventure.`;
      playLabel.textContent = "LET'S GO";
      overlayNote.textContent = "NO DOWNLOAD · JUST PLAY";
    } else if (mode === "paused") {
      characterPicker.hidden = true;
      overlayKicker.textContent = "TAKE ALL THE TIME YOU NEED";
      overlayTitle.innerHTML = "A moment<br>in the sun.";
      overlayCopy.textContent = "Your trail is right where you left it. Ready when you are.";
      playLabel.textContent = "KEEP GOING";
      overlayNote.textContent = "PRESS ESC TO RESUME";
    } else if (mode === "won") {
      characterPicker.hidden = true;
      overlayKicker.textContent = "THE SUNSTONE IS HOME";
      overlayTitle.innerHTML = "Well done,<br>little sprout.";
      overlayCopy.textContent = `You brought ${collected} sunshards back to the meadow. What a lovely adventure.`;
      playLabel.textContent = "PLAY AGAIN";
      overlayNote.textContent = `BEST TRAIL: ${best} SUNSHARDS`;
    } else if (mode === "lost") {
      characterPicker.hidden = true;
      overlayKicker.textContent = "EVERY TRAIL HAS A TURNING";
      overlayTitle.innerHTML = "One more<br>little try?";
      overlayCopy.textContent = "The meadow will be here, and Pip is always ready for another adventure.";
      playLabel.textContent = "TRY AGAIN";
      overlayNote.textContent = `BEST TRAIL: ${best} SUNSHARDS`;
    }
  }

  function startGame() {
    state = "playing";
    stage.classList.remove("is-overlay");
    overlay.classList.add("is-hidden");
    input.left = false; input.right = false; input.jump = false;
    resetGame();
    canvas.focus({ preventScroll: true });
  }

  function resumeGame() {
    state = "playing";
    stage.classList.remove("is-overlay");
    overlay.classList.add("is-hidden");
    input.left = false; input.right = false; input.jump = false;
    canvas.focus({ preventScroll: true });
  }

  function resetGame() {
    player.x = 74; player.y = FLOOR_Y - player.h; player.vx = 0; player.vy = 0;
    player.grounded = false; player.facing = 1; player.coyote = 0; player.jumpBuffer = 0; player.invulnerable = 0;
    player.onMovingPlatform = null;
    cameraX = 0; collected = 0; lives = 3;
    currentBiomeIndex = 0;
    zoneToast.classList.remove("is-visible");
    zoneToastUntil = 0;
    checkpoints.forEach(checkpoint => { checkpoint.active = false; });
    shardSpots.forEach(shard => { shard.collected = false; });
    enemies.forEach(enemy => {
      enemy.alive = true;
      if (enemy.kind === "moth") {
        enemy.x = enemy.homeX; enemy.y = enemy.homeY; enemy.vx = 0; enemy.vy = 0;
      }
    });
    particles.length = 0;
    updateHud();
  }

  function updateHud() {
    shardCount.textContent = String(collected).padStart(2, "0");
    bestCount.textContent = `BEST ${String(best).padStart(2, "0")}`;
    livesDisplay.setAttribute("aria-label", `${lives} ${lives === 1 ? "life" : "lives"}`);
    [...livesDisplay.children].forEach((heart, index) => heart.classList.toggle("lost", index >= lives));
    const biomeIndex = biomes.findIndex(biome => player.x >= biome.start && player.x < biome.end);
    const biome = biomes[biomeIndex < 0 ? biomes.length - 1 : biomeIndex];
    progressLabel.textContent = biome.name;
    worldName.textContent = biome.name;
    if (biomeIndex !== currentBiomeIndex) {
      currentBiomeIndex = biomeIndex;
      if (state === "playing" && biomeIndex > 0) {
        zoneToast.textContent = `NOW ENTERING · ${biome.name}`;
        zoneToast.classList.add("is-visible");
        zoneToastUntil = elapsed + 2600;
      }
    }
    if (zoneToastUntil && elapsed > zoneToastUntil) {
      zoneToast.classList.remove("is-visible");
      zoneToastUntil = 0;
    }
  }

  function playTone(frequency, duration = .08, type = "sine", volume = .045) {
    if (!soundOn) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === "suspended") audioContext.resume();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
      gain.gain.setValueAtTime(volume, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
      oscillator.connect(gain); gain.connect(audioContext.destination);
      oscillator.start(); oscillator.stop(audioContext.currentTime + duration);
    } catch (error) {
      console.warn("Audio is unavailable in this browser.", error);
      soundOn = false;
      soundButton.setAttribute("aria-label", "Turn sound on");
      soundButton.title = "Sound off";
    }
  }

  function burst(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 3;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1.2, life: 32 + Math.random() * 15, maxLife: 47, size: 2 + Math.random() * 3, color });
    }
  }

  function landOnPlatform(previousBottom) {
    let landing = null;
    for (const platform of [...platforms, ...movingPlatforms]) {
      if (player.vy >= 0 && previousBottom <= platform.y && player.y + player.h >= platform.y &&
          player.x + player.w > platform.x && player.x < platform.x + platform.w) {
        if (!landing || platform.y < landing.y) landing = platform;
      }
    }
    if (landing) {
      const wasAirborne = !player.grounded;
      player.y = landing.y - player.h;
      player.vy = 0;
      player.grounded = true;
      player.coyote = 8;
      player.onMovingPlatform = movingPlatforms.includes(landing) ? landing : null;
      if (wasAirborne) burst(player.x + player.w / 2, player.y + player.h, "#d7dcaa", 7);
      return true;
    }
    return false;
  }

  function respawn() {
    lives--;
    playTone(155, .19, "triangle", .065);
    if (lives <= 0) {
      saveBest();
      setOverlay("lost");
      updateHud();
      return;
    }
    const lastCheckpoint = [...checkpoints].reverse().find(checkpoint => checkpoint.active);
    player.x = lastCheckpoint ? lastCheckpoint.x : 74;
    player.y = FLOOR_Y - player.h;
    player.vx = 0; player.vy = 0; player.invulnerable = 100;
    cameraX = Math.max(0, Math.min(WORLD_WIDTH - WIDTH, player.x - WIDTH * .34));
    updateHud();
  }

  function collideHazards() {
    for (const spike of spikes) {
      if (player.x + player.w > spike.x + 3 && player.x < spike.x + spike.w - 3 &&
          player.y + player.h > spike.y + 11 && player.y + player.h < spike.y + 24 && player.invulnerable <= 0) {
        respawn();
        return;
      }
    }
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      if (enemy.kind === "moth") {
        const distance = Math.hypot(player.x + player.w / 2 - enemy.x, player.y + player.h / 2 - enemy.y);
        if (distance < 27 && player.invulnerable <= 0) {
          burst(enemy.x, enemy.y, "#f4e3bf", 10);
          respawn();
          return;
        }
        continue;
      }
      const overlaps = player.x + player.w - 5 > enemy.x - 12 && player.x + 5 < enemy.x + 12 &&
        player.y + player.h > enemy.y - 20 && player.y + 5 < enemy.y + 2;
      if (!overlaps) continue;
      if (player.vy > 1 && player.y + player.h < enemy.y - 5) {
        enemy.alive = false;
        player.vy = -8.7;
        burst(enemy.x, enemy.y - 5, "#a17b52", 10);
        playTone(330, .11, "triangle");
      } else if (player.invulnerable <= 0) {
        respawn();
        return;
      }
    }
  }

  function update(delta) {
    if (state !== "playing") return;
    elapsed += delta;
    const step = Math.min(delta / 16.67, 2);
    movingPlatforms.forEach(platform => {
      const previousX = platform.x;
      platform.x = platform.baseX + Math.sin(elapsed * platform.speed + platform.phase) * platform.range;
      platform.dx = platform.x - previousX;
    });
    if (player.onMovingPlatform) {
      player.x += player.onMovingPlatform.dx * step;
    }
    player.anim += step * (Math.abs(player.vx) > .3 ? .18 : .04);
    if (player.invulnerable > 0) player.invulnerable -= step;
    if (input.jump) player.jumpBuffer = 9;
    else player.jumpBuffer = Math.max(0, player.jumpBuffer - step);

    const direction = Number(input.right) - Number(input.left);
    if (direction) {
      player.vx += direction * .72 * step;
      const maxSpeed = characters[selectedCharacter].speed;
      player.vx = Math.max(-maxSpeed, Math.min(maxSpeed, player.vx));
      player.facing = direction;
    } else {
      player.vx *= Math.pow(.79, step);
      if (Math.abs(player.vx) < .12) player.vx = 0;
    }

    if (player.grounded) player.coyote = 8;
    else player.coyote = Math.max(0, player.coyote - step);
    if (player.jumpBuffer > 0 && player.coyote > 0) {
      player.vy = -characters[selectedCharacter].jump;
      player.grounded = false;
      player.coyote = 0;
      player.jumpBuffer = 0;
      burst(player.x + player.w / 2, player.y + player.h, "#dce8b6", 5);
      playTone(410, .09, "sine");
    }
    if (!input.jump && player.vy < -5.5) player.vy *= 0.86;

    player.x += player.vx * step;
    player.x = Math.max(0, Math.min(WORLD_WIDTH - player.w, player.x));
    const previousBottom = player.y + player.h;
    player.vy = Math.min(14, player.vy + GRAVITY * step);
    player.y += player.vy * step;
    player.grounded = false;
    player.onMovingPlatform = null;
    landOnPlatform(previousBottom);

    if (player.y > HEIGHT + 95) respawn();
    if (state !== "playing") return;

    for (const shard of shardSpots) {
      if (!shard.collected && Math.hypot(player.x + player.w / 2 - shard.x, player.y + player.h / 2 - shard.y) < 27) {
        shard.collected = true;
        collected++;
        burst(shard.x, shard.y, "#ffe083", 7);
        playTone(630 + (collected % 4) * 90, .08);
      }
    }
    checkpoints.forEach(checkpoint => {
      if (checkpoint.active || player.x < checkpoint.x) return;
      checkpoint.active = true;
      burst(checkpoint.x, FLOOR_Y - 48, "#a5e8b3", 15);
      playTone(520, .15, "sine");
    });

    enemies.forEach(enemy => {
      if (!enemy.alive) return;
      const biomeIndex = biomes.findIndex(biome => enemy.x >= biome.start && enemy.x < biome.end);
      const difficulty = 1 + Math.max(0, biomeIndex) * .12;
      if (enemy.kind === "moth") {
        const dx = player.x + player.w / 2 - enemy.x;
        const dy = player.y + player.h / 2 - enemy.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 560 && distance > 1) {
          const speed = 2.15 * difficulty;
          enemy.vx += (dx / distance * speed - enemy.vx) * .045 * step;
          enemy.vy += (dy / distance * speed - enemy.vy) * .045 * step;
        } else {
          const homeX = enemy.homeX + Math.sin(elapsed * .0007 + enemy.phase) * 42;
          const homeY = enemy.homeY + Math.sin(elapsed * .0014 + enemy.phase) * 20;
          enemy.vx += (homeX - enemy.x) * .008 * step;
          enemy.vy += (homeY - enemy.y) * .008 * step;
          enemy.vx *= Math.pow(.96, step);
          enemy.vy *= Math.pow(.96, step);
        }
        enemy.x = Math.max(0, Math.min(WORLD_WIDTH, enemy.x + enemy.vx * step));
        enemy.y = Math.max(115, Math.min(FLOOR_Y - 36, enemy.y + enemy.vy * step));
        return;
      }
      enemy.x += enemy.vx * difficulty * step;
      if (enemy.x < enemy.min || enemy.x > enemy.max) enemy.vx *= -1;
    });
    collideHazards();

    for (let i = particles.length - 1; i >= 0; i--) {
      const particle = particles[i];
      particle.x += particle.vx * step; particle.y += particle.vy * step;
      particle.vy += .12 * step; particle.life -= step;
      if (particle.life <= 0) particles.splice(i, 1);
    }

    const targetCamera = Math.max(0, Math.min(WORLD_WIDTH - WIDTH, player.x - WIDTH * .36));
    cameraX += (targetCamera - cameraX) * Math.min(.13 * step, 1);
    updateHud();
    if (player.x > 11935) {
      saveBest();
      playTone(880, .24, "sine", .055);
      setOverlay("won");
      updateHud();
    }
  }

  function roundRect(x, y, w, h, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
  }

  function drawBackground() {
    const biome = getBiomeAt(cameraX + WIDTH / 2);
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, biome.top); sky.addColorStop(.63, biome.middle); sky.addColorStop(1, biome.bottom);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const glow = ctx.createRadialGradient(744, 117, 12, 744, 117, 205);
    glow.addColorStop(0, biome.name === "THE AMBERLEAF TRAIL" ? "#ffd9a8d1" : "#fff3c9c4");
    glow.addColorStop(1, "#fff3c900");
    ctx.fillStyle = glow; ctx.fillRect(555, 0, 380, 310);
    ctx.fillStyle = "#ffedb4"; ctx.beginPath(); ctx.arc(744, 117, 38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff8d8"; ctx.beginPath(); ctx.arc(731, 105, 8, 0, Math.PI * 2); ctx.fill();

    drawCloud(150 - cameraX * .09 + elapsed * .006, 105, .9, .7);
    drawCloud(525 - cameraX * .13 + elapsed * .004, 74, 1.1, .6);
    drawCloud(895 - cameraX * .08 + elapsed * .005, 155, .75, .8);
    drawCloud(1100 - cameraX * .1 + elapsed * .003, 113, 1, .6);

    ctx.fillStyle = biome.far;
    ctx.beginPath(); ctx.moveTo(0, 328);
    for (let x = 0; x <= WIDTH + 20; x += 16) {
      const ridge = 334 + Math.sin((x + cameraX * .12) * .004) * 28 + Math.sin((x + cameraX * .12) * .011) * 12;
      ctx.lineTo(x, ridge);
    }
    ctx.lineTo(WIDTH, HEIGHT); ctx.lineTo(0, HEIGHT); ctx.fill();

    ctx.fillStyle = biome.hills;
    ctx.beginPath(); ctx.moveTo(0, 346);
    for (let x = 0; x <= WIDTH + 20; x += 20) ctx.lineTo(x, 338 + Math.sin((x + cameraX * .17) * .006) * 38 + Math.sin((x + cameraX * .17) * .013) * 14);
    ctx.lineTo(WIDTH, HEIGHT); ctx.lineTo(0, HEIGHT); ctx.fill();
    ctx.fillStyle = biome.near;
    ctx.beginPath(); ctx.moveTo(0, 405);
    for (let x = 0; x <= WIDTH + 20; x += 20) ctx.lineTo(x, 401 + Math.sin((x + cameraX * .3) * .008) * 27 + Math.sin((x + cameraX * .3) * .017) * 12);
    ctx.lineTo(WIDTH, HEIGHT); ctx.lineTo(0, HEIGHT); ctx.fill();
    drawDistantTrees();
  }

  function drawCloud(x, y, scale, alpha) {
    x = ((x % 1260) + 1260) % 1260 - 150;
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.globalAlpha = alpha;
    ctx.fillStyle = "#f4fff0";
    ctx.beginPath();
    ctx.ellipse(0, 10, 39, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(-19, 3, 19, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(1, -5, 22, 21, 0, 0, Math.PI * 2);
    ctx.ellipse(22, 4, 20, 15, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.restore();
  }

  function drawDistantTrees() {
    const biome = getBiomeAt(cameraX + WIDTH / 2);
    for (let i = 0; i < 13; i++) {
      const x = ((i * 112 - cameraX * .48 + 2200) % 1500 + 1500) % 1500 - 120;
      const y = 406 + Math.sin(i * 2.8) * 11;
      const crown = 19 + (i % 3) * 4;
      const trunk = ctx.createLinearGradient(x - 4, y - 20, x + 5, y);
      trunk.addColorStop(0, "#715f53"); trunk.addColorStop(.5, "#a17f62"); trunk.addColorStop(1, "#66584d");
      ctx.fillStyle = trunk;
      ctx.beginPath(); ctx.moveTo(x - 4, y + 3); ctx.lineTo(x - 2, y - 29); ctx.lineTo(x + 2, y - 35); ctx.lineTo(x + 5, y + 3); ctx.closePath(); ctx.fill();
      if (biome.name === "THE WHISPERING PINES") {
        ctx.fillStyle = i % 2 ? "#527e65" : biome.trees;
        for (let tier = 0; tier < 3; tier++) {
          const tierY = y - 24 - tier * 13;
          const halfWidth = 19 - tier * 4;
          ctx.beginPath(); ctx.moveTo(x, tierY - 18); ctx.lineTo(x - halfWidth, tierY + 9); ctx.lineTo(x + halfWidth, tierY + 9); ctx.closePath(); ctx.fill();
        }
        ctx.strokeStyle = "#a3bd8b88"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, y - 47); ctx.lineTo(x - 8, y - 28); ctx.moveTo(x, y - 35); ctx.lineTo(x + 9, y - 16); ctx.stroke();
      } else if (biome.name === "THE WINDWORN HEIGHTS") {
        ctx.fillStyle = i % 3 === 0 ? "#7a8a78" : "#8a9580";
        ctx.beginPath(); ctx.moveTo(x - crown, y + 3); ctx.lineTo(x - crown * .55, y - 23); ctx.lineTo(x - 3, y - 39 - (i % 3) * 4); ctx.lineTo(x + crown * .18, y - 22); ctx.lineTo(x + crown, y + 3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#d4d0b188";
        ctx.beginPath(); ctx.moveTo(x - 3, y - 39 - (i % 3) * 4); ctx.lineTo(x + 3, y - 25); ctx.lineTo(x - 4, y - 28); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = biome.trees;
        ctx.beginPath(); ctx.ellipse(x, y - 32, crown, crown * .8, -.12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = i % 2 ? biome.hills : biome.trees;
        ctx.beginPath(); ctx.ellipse(x - 8, y - 39, crown * .64, crown * .53, -.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = biome.name === "THE AMBERLEAF TRAIL" ? "#f5d09c" : "#9bc0a0";
        ctx.globalAlpha = .52;
        ctx.beginPath(); ctx.ellipse(x - 11, y - 43, crown * .3, crown * .21, -.4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawWorld() {
    ctx.save();
    ctx.translate(-cameraX, 0);

    drawCreek();
    platforms.forEach(drawTerrain);
    drawMovingPlatforms();

    drawSpikes();
    drawCheckPoints();
    drawFlowers();
    drawShards();
    drawEnemies();
    drawGoal();
    drawPlayer();
    drawParticles();
    ctx.restore();
  }

  function drawMovingPlatforms() {
    movingPlatforms.forEach(platform => {
      const biome = getBiomeAt(platform.x);
      ctx.save();
      ctx.fillStyle = "#76543b";
      roundRect(platform.x, platform.y + 7, platform.w, 31, 7);
      ctx.fill();
      ctx.fillStyle = biome.grass;
      roundRect(platform.x, platform.y, platform.w, 12, [6, 6, 2, 2]);
      ctx.fill();
      ctx.fillStyle = "#d7c7a1";
      ctx.globalAlpha = .45;
      ctx.fillRect(platform.x + 12, platform.y + 17, platform.w - 24, 3);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff1b0";
      ctx.beginPath();
      ctx.moveTo(platform.x + 10, platform.y + 1);
      ctx.lineTo(platform.x + 16, platform.y - 6);
      ctx.lineTo(platform.x + 22, platform.y + 1);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawTerrain(platform) {
    const { x, y, w } = platform;
    const h = HEIGHT - y + 22;
    const isGround = y === FLOOR_Y;
    const biome = getBiomeAt(x + w / 2);
    if (platform.surface === "mushroom") {
      ctx.fillStyle = "#f3e5c4";
      roundRect(x + w * .34, y + 7, w * .32, 38, 9);
      ctx.fill();
      ctx.fillStyle = "#bd655d";
      roundRect(x, y - 5, w, 18, [12, 12, 5, 5]);
      ctx.fill();
      ctx.fillStyle = "#fff1d2";
      for (let spot = 0; spot < 4; spot++) {
        const spotX = x + w * (.18 + spot * .21);
        ctx.beginPath(); ctx.ellipse(spotX, y + (spot % 2 ? 2 : 0), 5, 3, 0, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }

    if (platform.surface === "brick") {
      const brickFace = ctx.createLinearGradient(0, y, 0, y + 25);
      brickFace.addColorStop(0, "#d5a56e"); brickFace.addColorStop(1, "#9d704d");
      ctx.fillStyle = brickFace;
      roundRect(x, y, w, 25, 4);
      ctx.fill();
      ctx.strokeStyle = "#76543b";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, w - 4, 21);
      for (let seamX = x + 24; seamX < x + w; seamX += 24) {
        ctx.beginPath(); ctx.moveTo(seamX, y + 2); ctx.lineTo(seamX, y + 11); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(seamX - 12, y + 12); ctx.lineTo(seamX - 12, y + 22); ctx.stroke();
      }
      return;
    }

    const dirt = ctx.createLinearGradient(0, y, 0, HEIGHT);
    dirt.addColorStop(0, isGround ? biome.dirtTop : "#987052");
    dirt.addColorStop(.22, isGround ? biome.dirtMid : "#ae815d");
    dirt.addColorStop(1, isGround ? biome.dirtBottom : "#8a654d");
    ctx.fillStyle = dirt;
    roundRect(x, y + 5, w, h, isGround ? 5 : 7);
    ctx.fill();

    ctx.fillStyle = biome.grass;
    roundRect(x, y, w, 13, [6, 6, 2, 2]);
    ctx.fill();
    const turf = ctx.createLinearGradient(0, y, 0, y + 10);
    turf.addColorStop(0, biome.grass); turf.addColorStop(.45, biome.grass); turf.addColorStop(1, "#63864e");
    ctx.fillStyle = turf;
    roundRect(x, y, w, 9, [6, 6, 1, 1]);
    ctx.fill();

    for (let px = x + 13; px < x + w - 9; px += 37) {
      const seed = Math.abs(Math.sin(px * .19 + y) * 1000);
      const size = 2 + seed % 3;
      ctx.fillStyle = seed % 2 > 1 ? "#c4cc8a" : "#aebd78";
      ctx.globalAlpha = .7;
      ctx.beginPath(); ctx.ellipse(px, y + 3, size + 2, size, seed, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    for (let px = x + 22; px < x + w - 14; px += 63) {
      const seed = Math.sin(px * .13 + y * .21);
      const markY = y + 23 + Math.abs(seed) * Math.max(8, h * .44);
      const pebble = Math.abs(seed) * 4 + 2;
      ctx.fillStyle = "#795c48";
      ctx.globalAlpha = .28;
      ctx.beginPath(); ctx.ellipse(px, markY, pebble + 3, pebble, seed, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d1a47a";
      ctx.globalAlpha = .32;
      ctx.beginPath(); ctx.ellipse(px - 1, markY - 1, pebble, pebble * .55, seed, Math.PI, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (!isGround) {
      ctx.fillStyle = biome.grass;
      for (let px = x + 9; px < x + w - 6; px += 28) {
        const height = 3 + Math.abs(Math.sin(px * .3)) * 4;
        ctx.beginPath(); ctx.moveTo(px - 3, y + 3); ctx.quadraticCurveTo(px - 2, y - height, px, y - height - 1); ctx.quadraticCurveTo(px + 1, y - 2, px + 3, y + 2); ctx.fill();
      }
    }
  }

  function drawSpikes() {
    for (const spike of spikes) {
      for (let x = spike.x; x < spike.x + spike.w; x += 14) {
        ctx.fillStyle = "#627b74";
        ctx.beginPath(); ctx.moveTo(x, spike.y + 21); ctx.lineTo(x + 7, spike.y); ctx.lineTo(x + 14, spike.y + 21); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#d1e1bd";
        ctx.beginPath(); ctx.moveTo(x + 6, spike.y + 3); ctx.lineTo(x + 7, spike.y); ctx.lineTo(x + 9, spike.y + 8); ctx.closePath(); ctx.fill();
      }
    }
  }

  function drawFlowers() {
    const start = Math.floor(cameraX / 54) * 54;
    for (let x = start; x < cameraX + WIDTH + 54; x += 54) {
      if (spikes.some(spike => x > spike.x - 20 && x < spike.x + spike.w + 20)) continue;
      const ground = platforms.some(platform => platform.y === FLOOR_Y && x >= platform.x + 15 && x <= platform.x + platform.w - 15);
      if (!ground || x % 4 === 1) continue;
      const flowerX = x + (x % 3) * 6;
      ctx.fillStyle = "#5f8156";
      ctx.beginPath(); ctx.ellipse(flowerX, FLOOR_Y - 4, 8, 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#507f55"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(flowerX, FLOOR_Y - 1); ctx.lineTo(flowerX + 1, FLOOR_Y - 13); ctx.stroke();
      ctx.fillStyle = "#82a767";
      ctx.beginPath(); ctx.ellipse(flowerX - 4, FLOOR_Y - 7, 4, 1.7, -.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(flowerX + 4, FLOOR_Y - 10, 4, 1.7, .5, 0, Math.PI * 2); ctx.fill();
      const petals = ["#fff3cf", "#f7b7a5", "#e7c8e5"];
      ctx.fillStyle = petals[Math.abs(Math.floor(x / 54)) % petals.length];
      for (let petal = 0; petal < 5; petal++) {
        const angle = petal * Math.PI * .4;
        ctx.beginPath(); ctx.ellipse(flowerX + Math.cos(angle) * 3.5, FLOOR_Y - 14 + Math.sin(angle) * 3.5, 2, 3.2, angle, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#dcb65c"; ctx.beginPath(); ctx.arc(flowerX, FLOOR_Y - 14, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawShards() {
    for (const shard of shardSpots) {
      if (shard.collected) continue;
      const bob = Math.sin(elapsed * .004 + shard.phase) * 3;
      const x = shard.x, y = shard.y + bob;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(elapsed * .002 + shard.phase) * .16);
      ctx.fillStyle = "#de9d38"; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, -2); ctx.lineTo(0, 10); ctx.lineTo(-7, -2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fff0a6"; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(4, -2); ctx.lineTo(0, 6); ctx.lineTo(-3, -2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fff9db"; ctx.beginPath(); ctx.arc(-1.5, -2, 1.4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }

  function drawEnemies() {
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      const bob = Math.sin(elapsed * .012 + enemy.x) * 1.4;
      ctx.save(); ctx.translate(enemy.x, enemy.y + bob);
      if (enemy.kind === "moth") {
        const flap = Math.sin(elapsed * .025 + enemy.x) * .35;
        ctx.fillStyle = "#f4e3bf";
        ctx.beginPath(); ctx.ellipse(-8, -3, 10, 5, -flap, 0, Math.PI * 2); ctx.ellipse(8, -3, 10, 5, flap, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#dba970";
        ctx.beginPath(); ctx.ellipse(-8, -3, 5, 2, -flap, 0, Math.PI * 2); ctx.ellipse(8, -3, 5, 2, flap, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#765f4b";
        ctx.beginPath(); ctx.ellipse(0, -3, 3, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff8dc";
        ctx.beginPath(); ctx.arc(-1, -6, 1, 0, Math.PI * 2); ctx.arc(1, -6, 1, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        continue;
      }
      ctx.fillStyle = "#805e49";
      ctx.beginPath(); ctx.ellipse(0, -8, 13, 11, 0, Math.PI, 0); ctx.lineTo(13, 0); ctx.ellipse(0, 0, 13, 5, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = "#a9805c";
      ctx.beginPath(); ctx.ellipse(0, -8, 11, 9, 0, Math.PI, 0); ctx.lineTo(11, -7); ctx.ellipse(0, -7, 11, 4, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = "#fbf0d7"; ctx.beginPath(); ctx.ellipse(-4, -8, 2, 3, 0, 0, Math.PI * 2); ctx.ellipse(4, -8, 2, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#35423b"; ctx.beginPath(); ctx.arc(-4, -8, 1, 0, Math.PI * 2); ctx.arc(4, -8, 1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawCheckPoints() {
    for (const checkpoint of checkpoints) {
      const x = checkpoint.x;
      ctx.fillStyle = "#765f4b"; ctx.fillRect(x, FLOOR_Y - 60, 5, 59);
      ctx.fillStyle = checkpoint.active ? "#ecb85c" : "#adc89a";
      ctx.beginPath(); ctx.moveTo(x + 5, FLOOR_Y - 58); ctx.lineTo(x + 29, FLOOR_Y - 49); ctx.lineTo(x + 5, FLOOR_Y - 40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fff3d4"; ctx.beginPath(); ctx.arc(x + 2.5, FLOOR_Y - 62, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawGoal() {
    const x = 11940;
    ctx.fillStyle = "#6b594b"; ctx.fillRect(x, FLOOR_Y - 74, 6, 73);
    ctx.fillStyle = "#d98a70"; ctx.beginPath(); ctx.moveTo(x + 6, FLOOR_Y - 72); ctx.lineTo(x + 52, FLOOR_Y - 57); ctx.lineTo(x + 6, FLOOR_Y - 42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff3d4"; ctx.font = "16px sans-serif"; ctx.fillText("✦", x + 17, FLOOR_Y - 53);
    ctx.fillStyle = "#f4dfaa"; ctx.beginPath(); ctx.ellipse(x + 2, FLOOR_Y - 2, 16, 3, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawPlayer() {
    if (player.invulnerable > 0 && Math.floor(player.invulnerable / 5) % 2 === 0) return;
    const x = player.x, y = player.y;
    const character = characters[selectedCharacter];
    const running = Math.abs(player.vx) > .5 && player.grounded;
    const legSwing = running ? Math.sin(player.anim * 2) * 3 : 0;
    ctx.save();
    ctx.translate(x + player.w / 2, y);
    ctx.scale(player.facing, 1);

    // Let each meadow friend keep their own colors and signature sprout.
    ctx.fillStyle = character.cape;
    ctx.beginPath(); ctx.moveTo(-4, 19); ctx.quadraticCurveTo(-17 - Math.abs(player.vx) * 1.2, 23, -13, 36); ctx.quadraticCurveTo(-6, 32, 1, 27); ctx.closePath(); ctx.fill();
    ctx.fillStyle = character.hood;
    ctx.beginPath(); ctx.ellipse(-1, 12, 14, 17, -.12, Math.PI, 0); ctx.lineTo(13, 15); ctx.quadraticCurveTo(10, 21, 4, 22); ctx.lineTo(-8, 23); ctx.quadraticCurveTo(-13, 20, -14, 15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = character.leaf;
    if (character.style === "twin") {
      ctx.beginPath(); ctx.ellipse(-6, 4, 4, 10, -.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(1, 2, 4, 10, .7, 0, Math.PI * 2); ctx.fill();
    } else if (character.style === "flower") {
      for (let petal = 0; petal < 5; petal++) {
        const angle = petal * Math.PI * .4;
        ctx.beginPath(); ctx.ellipse(-3 + Math.cos(angle) * 4, 3 + Math.sin(angle) * 4, 2.8, 4, angle, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = character.accent;
      ctx.beginPath(); ctx.arc(-3, 3, 2.2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(-3, 5, 4, 11, -.65, 0, Math.PI * 2); ctx.fill();
    }

    // Round, warm face.
    ctx.fillStyle = character.skin;
    ctx.beginPath(); ctx.ellipse(2, 18, 11, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#34433d";
    ctx.beginPath(); ctx.arc(6, 17, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = character.accent;
    ctx.beginPath(); ctx.arc(10, 21, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff2dc";
    ctx.beginPath(); ctx.ellipse(1, 14, 3.2, 1.4, -.4, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = character.boots;
    roundRect(-7 + legSwing, 34, 9, 7, 3); ctx.fill();
    roundRect(3 - legSwing, 34, 9, 7, 3); ctx.fill();
    ctx.fillStyle = "#f1d2a7";
    ctx.beginPath(); ctx.arc(11, 27, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawParticles() {
    for (const particle of particles) {
      ctx.globalAlpha = Math.min(1, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function frame(time) {
    const delta = lastTime ? Math.min(time - lastTime, 40) : 16.67;
    lastTime = time;
    update(delta);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();
    drawWorld();
    requestAnimationFrame(frame);
  }

  function setInput(control, pressed) {
    if (control in input) input[control] = pressed;
  }

  window.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    const onButton = event.target instanceof Element && Boolean(event.target.closest("button"));
    if (["arrowleft", "arrowright", "arrowup", " "].includes(key) && !onButton) event.preventDefault();
    if (key === "arrowleft" || key === "a") setInput("left", true);
    if (key === "arrowright" || key === "d") setInput("right", true);
    if (key === "arrowup" || key === "w" || key === " ") setInput("jump", true);
    if (key === "escape" && state === "playing") setOverlay("paused");
    else if (key === "escape" && state === "paused") resumeGame();
    if ((key === "enter" || key === " ") && state !== "playing" && !onButton) {
      event.preventDefault();
      if (state === "paused") resumeGame();
      else startGame();
    }
  });

  window.addEventListener("keyup", event => {
    const key = event.key.toLowerCase();
    if (key === "arrowleft" || key === "a") setInput("left", false);
    if (key === "arrowright" || key === "d") setInput("right", false);
    if (key === "arrowup" || key === "w" || key === " ") setInput("jump", false);
  });

  window.addEventListener("blur", () => {
    input.left = false; input.right = false; input.jump = false;
    if (state === "playing") setOverlay("paused");
  });

  playButton.addEventListener("click", () => {
    if (state === "paused") resumeGame();
    else startGame();
  });
  document.getElementById("restart-button").addEventListener("click", startGame);
  newLevelButton.addEventListener("click", () => {
    const seed = (Math.floor(Math.random() * 0xffffffff) ^ Date.now()) >>> 0;
    window.location.hash = `seed=${seed}`;
    window.location.reload();
  });
  characterPicker.querySelectorAll(".character-option").forEach(option => {
    option.addEventListener("click", () => chooseCharacter(option.dataset.character));
  });
  soundButton.addEventListener("click", () => {
    soundOn = !soundOn;
    soundButton.setAttribute("aria-label", soundOn ? "Turn sound off" : "Turn sound on");
    soundButton.title = soundOn ? "Sound on" : "Sound off";
    if (soundOn) playTone(660, .09);
  });

  document.querySelectorAll(".touch-button").forEach(button => {
    const control = button.dataset.control;
    const release = event => { event.preventDefault(); setInput(control, false); };
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      setInput(control, true);
    });
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", () => setInput(control, false));
  });

  requestAnimationFrame(frame);
})();
