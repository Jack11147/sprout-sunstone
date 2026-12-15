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
  const progressLabel = document.getElementById("progress-label");
  const livesDisplay = document.getElementById("lives");
  const soundButton = document.getElementById("sound-button");
  const characterPicker = document.querySelector(".character-picker");

  const WIDTH = 960;
  const HEIGHT = 540;
  const WORLD_WIDTH = 4140;
  const GRAVITY = 0.62;
  const FLOOR_Y = 472;
  const characters = {
    pip: { name: "Pip", skin: "#efc69a", hood: "#668e61", leaf: "#8fb978", cape: "#e28c66", boots: "#765346", accent: "#d98772", style: "leaf" },
    fern: { name: "Fern", skin: "#d99c78", hood: "#467b83", leaf: "#83c2b1", cape: "#758fc0", boots: "#514c68", accent: "#f0d47a", style: "twin" },
    moss: { name: "Moss", skin: "#f0d0a6", hood: "#9b6949", leaf: "#d7a950", cape: "#78966d", boots: "#624e45", accent: "#e58d70", style: "flower" }
  };

  const platforms = [
    { x: 0, y: FLOOR_Y, w: 760 }, { x: 850, y: FLOOR_Y, w: 520 },
    { x: 1460, y: FLOOR_Y, w: 510 }, { x: 2055, y: FLOOR_Y, w: 570 },
    { x: 2705, y: FLOOR_Y, w: 575 }, { x: 3370, y: FLOOR_Y, w: 770 },
    { x: 225, y: 386, w: 142 }, { x: 515, y: 323, w: 120 },
    { x: 1010, y: 388, w: 150 }, { x: 1198, y: 325, w: 110 },
    { x: 1600, y: 388, w: 134 }, { x: 1805, y: 322, w: 126 },
    { x: 2160, y: 392, w: 140 }, { x: 2398, y: 329, w: 126 },
    { x: 2804, y: 386, w: 142 }, { x: 3028, y: 322, w: 124 },
    { x: 3492, y: 385, w: 148 }, { x: 3730, y: 320, w: 128 }
  ];

  const shardSpots = [
    [267, 352], [319, 352], [371, 352], [550, 287], [601, 287], [655, 435],
    [931, 435], [1052, 353], [1100, 353], [1248, 291], [1304, 435], [1540, 435],
    [1640, 354], [1687, 354], [1840, 287], [1888, 287], [1995, 435], [2133, 435],
    [2202, 358], [2249, 358], [2450, 294], [2500, 294], [2630, 435], [2782, 435],
    [2848, 352], [2897, 352], [3080, 287], [3129, 287], [3294, 435], [3440, 435],
    [3540, 351], [3590, 351], [3780, 284], [3830, 284], [3980, 435]
  ].map(([x, y], i) => ({ x, y, collected: false, phase: i * .72 }));

  const spikes = [
    { x: 670, y: FLOOR_Y - 22, w: 42 }, { x: 1345, y: FLOOR_Y - 22, w: 42 },
    { x: 1930, y: FLOOR_Y - 22, w: 42 }, { x: 2570, y: FLOOR_Y - 22, w: 42 },
    { x: 3225, y: FLOOR_Y - 22, w: 42 }, { x: 3620, y: FLOOR_Y - 22, w: 42 }
  ];

  const enemies = [
    { x: 445, y: FLOOR_Y - 25, min: 405, max: 490, vx: 1.05, alive: true },
    { x: 965, y: FLOOR_Y - 25, min: 906, max: 1055, vx: 1.2, alive: true },
    { x: 1725, y: FLOOR_Y - 25, min: 1647, max: 1875, vx: 1.25, alive: true },
    { x: 2325, y: FLOOR_Y - 25, min: 2085, max: 2210, vx: 1.35, alive: true },
    { x: 2880, y: FLOOR_Y - 25, min: 2732, max: 2810, vx: 1.2, alive: true },
    { x: 3490, y: FLOOR_Y - 25, min: 3410, max: 3535, vx: 1.35, alive: true }
  ];

  const checkpoint = { x: 2420, active: false };
  const input = { left: false, right: false, jump: false };
  const player = { x: 74, y: FLOOR_Y - 44, w: 30, h: 42, vx: 0, vy: 0, grounded: false, facing: 1, coyote: 0, jumpBuffer: 0, invulnerable: 0, anim: 0 };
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

  function chooseCharacter(id) {
    if (!characters[id]) return;
    selectedCharacter = id;
    characterPicker.querySelectorAll(".character-option").forEach(option => {
      const selected = option.dataset.character === id;
      option.classList.toggle("is-selected", selected);
      option.setAttribute("aria-pressed", String(selected));
    });
    overlayCopy.textContent = `${characters[id].name} is ready for a bright new day, a winding trail, and a little adventure.`;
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
    cameraX = 0; collected = 0; lives = 3; checkpoint.active = false;
    shardSpots.forEach(shard => { shard.collected = false; });
    enemies.forEach(enemy => { enemy.alive = true; });
    particles.length = 0;
    updateHud();
  }

  function updateHud() {
    shardCount.textContent = String(collected).padStart(2, "0");
    livesDisplay.setAttribute("aria-label", `${lives} ${lives === 1 ? "life" : "lives"}`);
    [...livesDisplay.children].forEach((heart, index) => heart.classList.toggle("lost", index >= lives));
    const zone = player.x < 1300 ? "THE WILDFLOWER WAY" : player.x < 2650 ? "THE MOSSY MILE" : "THE SUNSTONE RIDGE";
    progressLabel.textContent = zone;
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
    for (const platform of platforms) {
      if (player.vy >= 0 && previousBottom <= platform.y && player.y + player.h >= platform.y &&
          player.x + player.w > platform.x && player.x < platform.x + platform.w) {
        if (!landing || platform.y < landing.y) landing = platform;
      }
    }
    if (landing) {
      player.y = landing.y - player.h;
      player.vy = 0;
      player.grounded = true;
      player.coyote = 8;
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
    player.x = checkpoint.active ? checkpoint.x : 74;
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
    player.anim += step * (Math.abs(player.vx) > .3 ? .18 : .04);
    if (player.invulnerable > 0) player.invulnerable -= step;
    if (input.jump) player.jumpBuffer = 9;
    else player.jumpBuffer = Math.max(0, player.jumpBuffer - step);

    const direction = Number(input.right) - Number(input.left);
    if (direction) {
      player.vx += direction * .72 * step;
      player.vx = Math.max(-4.6, Math.min(4.6, player.vx));
      player.facing = direction;
    } else {
      player.vx *= Math.pow(.79, step);
      if (Math.abs(player.vx) < .12) player.vx = 0;
    }

    if (player.grounded) player.coyote = 8;
    else player.coyote = Math.max(0, player.coyote - step);
    if (player.jumpBuffer > 0 && player.coyote > 0) {
      player.vy = -13.1;
      player.grounded = false;
      player.coyote = 0;
      player.jumpBuffer = 0;
      playTone(410, .09, "sine");
    }

    player.x += player.vx * step;
    player.x = Math.max(0, Math.min(WORLD_WIDTH - player.w, player.x));
    const previousBottom = player.y + player.h;
    player.vy = Math.min(14, player.vy + GRAVITY * step);
    player.y += player.vy * step;
    player.grounded = false;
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
    if (!checkpoint.active && player.x > 2390) {
      checkpoint.active = true;
      burst(2420, FLOOR_Y - 48, "#a5e8b3", 15);
      playTone(520, .15, "sine");
    }

    enemies.forEach(enemy => {
      if (!enemy.alive) return;
      enemy.x += enemy.vx * step;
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
    if (player.x > 4020) {
      saveBest();
      setOverlay("won");
      updateHud();
    }
  }

  function roundRect(x, y, w, h, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#9cd2dc"); sky.addColorStop(.63, "#c3e8d8"); sky.addColorStop(1, "#e5edc7");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const glow = ctx.createRadialGradient(744, 117, 12, 744, 117, 205);
    glow.addColorStop(0, "#fff3c9c4"); glow.addColorStop(1, "#fff3c900");
    ctx.fillStyle = glow; ctx.fillRect(555, 0, 380, 310);
    ctx.fillStyle = "#ffedb4"; ctx.beginPath(); ctx.arc(744, 117, 38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff8d8"; ctx.beginPath(); ctx.arc(731, 105, 8, 0, Math.PI * 2); ctx.fill();

    drawCloud(150 - cameraX * .09 + elapsed * .006, 105, .9, .7);
    drawCloud(525 - cameraX * .13 + elapsed * .004, 74, 1.1, .6);
    drawCloud(895 - cameraX * .08 + elapsed * .005, 155, .75, .8);
    drawCloud(1100 - cameraX * .1 + elapsed * .003, 113, 1, .6);

    ctx.fillStyle = "#a8c9bf";
    ctx.beginPath(); ctx.moveTo(0, 328);
    for (let x = 0; x <= WIDTH + 20; x += 16) {
      const ridge = 334 + Math.sin((x + cameraX * .12) * .004) * 28 + Math.sin((x + cameraX * .12) * .011) * 12;
      ctx.lineTo(x, ridge);
    }
    ctx.lineTo(WIDTH, HEIGHT); ctx.lineTo(0, HEIGHT); ctx.fill();

    ctx.fillStyle = "#86b6ae";
    ctx.beginPath(); ctx.moveTo(0, 346);
    for (let x = 0; x <= WIDTH + 20; x += 20) ctx.lineTo(x, 338 + Math.sin((x + cameraX * .17) * .006) * 38 + Math.sin((x + cameraX * .17) * .013) * 14);
    ctx.lineTo(WIDTH, HEIGHT); ctx.lineTo(0, HEIGHT); ctx.fill();
    ctx.fillStyle = "#6f9f94";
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
    for (let i = 0; i < 13; i++) {
      const x = ((i * 112 - cameraX * .48 + 2200) % 1500 + 1500) % 1500 - 120;
      const y = 406 + Math.sin(i * 2.8) * 11;
      const crown = 19 + (i % 3) * 4;
      const trunk = ctx.createLinearGradient(x - 4, y - 20, x + 5, y);
      trunk.addColorStop(0, "#715f53"); trunk.addColorStop(.5, "#a17f62"); trunk.addColorStop(1, "#66584d");
      ctx.fillStyle = trunk;
      ctx.beginPath(); ctx.moveTo(x - 4, y + 3); ctx.lineTo(x - 2, y - 29); ctx.lineTo(x + 2, y - 35); ctx.lineTo(x + 5, y + 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#648d7d";
      ctx.beginPath(); ctx.ellipse(x, y - 32, crown, crown * .8, -.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i % 2 ? "#79a993" : "#74a38e";
      ctx.beginPath(); ctx.ellipse(x - 8, y - 39, crown * .64, crown * .53, -.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#9bc0a0";
      ctx.globalAlpha = .52;
      ctx.beginPath(); ctx.ellipse(x - 11, y - 43, crown * .3, crown * .21, -.4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawWorld() {
    ctx.save();
    ctx.translate(-cameraX, 0);

    platforms.forEach(drawTerrain);

    drawSpikes();
    drawCheckPoint();
    drawFlowers();
    drawShards();
    drawEnemies();
    drawGoal();
    drawPlayer();
    drawParticles();
    ctx.restore();
  }

  function drawTerrain(platform) {
    const { x, y, w } = platform;
    const h = HEIGHT - y + 22;
    const isGround = y === FLOOR_Y;
    const dirt = ctx.createLinearGradient(0, y, 0, HEIGHT);
    dirt.addColorStop(0, isGround ? "#a87959" : "#987052");
    dirt.addColorStop(.22, isGround ? "#bd9069" : "#ae815d");
    dirt.addColorStop(1, isGround ? "#9b7052" : "#8a654d");
    ctx.fillStyle = dirt;
    roundRect(x, y + 5, w, h, isGround ? 5 : 7);
    ctx.fill();

    ctx.fillStyle = "#527b54";
    roundRect(x, y, w, 13, [6, 6, 2, 2]);
    ctx.fill();
    const turf = ctx.createLinearGradient(0, y, 0, y + 10);
    turf.addColorStop(0, "#90ad68"); turf.addColorStop(.45, "#729759"); turf.addColorStop(1, "#63864e");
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
      ctx.fillStyle = "#719153";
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
      ctx.fillStyle = "#805e49";
      ctx.beginPath(); ctx.ellipse(0, -8, 13, 11, 0, Math.PI, 0); ctx.lineTo(13, 0); ctx.ellipse(0, 0, 13, 5, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = "#a9805c";
      ctx.beginPath(); ctx.ellipse(0, -8, 11, 9, 0, Math.PI, 0); ctx.lineTo(11, -7); ctx.ellipse(0, -7, 11, 4, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = "#fbf0d7"; ctx.beginPath(); ctx.ellipse(-4, -8, 2, 3, 0, 0, Math.PI * 2); ctx.ellipse(4, -8, 2, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#35423b"; ctx.beginPath(); ctx.arc(-4, -8, 1, 0, Math.PI * 2); ctx.arc(4, -8, 1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawCheckPoint() {
    const x = 2420;
    ctx.fillStyle = "#765f4b"; ctx.fillRect(x, FLOOR_Y - 60, 5, 59);
    ctx.fillStyle = checkpoint.active ? "#ecb85c" : "#adc89a";
    ctx.beginPath(); ctx.moveTo(x + 5, FLOOR_Y - 58); ctx.lineTo(x + 29, FLOOR_Y - 49); ctx.lineTo(x + 5, FLOOR_Y - 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff3d4"; ctx.beginPath(); ctx.arc(x + 2.5, FLOOR_Y - 62, 4, 0, Math.PI * 2); ctx.fill();
  }

  function drawGoal() {
    const x = 4030;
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
