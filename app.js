// ============================================
// NINJA ARENA: CONTROLES E ESTADO DO JOGO
// ============================================

const width = 800;
const height = 450;
const world = { width: 1400, height: 800 };
const arena = { left: 18, right: world.width - 18, top: 96, bottom: world.height - 18 };
const camera = { x: 0, y: 0 };
const campaignLength = 50;
const mapThemes = [
	{ floor: '#263b3b', grid: '#314b49', border: '#78908a', stone: '#425752', accent: '#55e0c3' },
	{ floor: '#353b49', grid: '#454c5b', border: '#8a91a1', stone: '#555b69', accent: '#9db7ff' },
	{ floor: '#3b302f', grid: '#51413d', border: '#a18470', stone: '#5d4942', accent: '#ffb36b' },
	{ floor: '#253541', grid: '#354c59', border: '#6f9ca0', stone: '#3d5661', accent: '#72ded1' }
];

const player = {
	x: world.width / 2,
	y: world.height / 2 + 20,
	speed: 3.2,
	velocityX: 0,
	velocityY: 0,
	direction: 'up',
	facingAngle: -Math.PI / 2,
	lastMove: 0,
	invulnerableUntil: 0,
	hp: 100,
	maxHp: 100,
	level: 1,
	xp: 0,
	skillPoints: 0,
	coins: 0,
	score: 0,
	damage: 1,
	shurikenSpeed: 8,
	shurikenCooldown: 350,
	doubleShuriken: false,
	upgrades: { shurikenSpeed: 0, rapidFire: 0, doubleShuriken: 0 },
	unlocked: { smoke: false, clone: false, flyingKick: false, flameArc: false, secretPulse: false, chakraBurst: false },
	gear: { blade: 0, armor: 0, boots: 0, focus: 0, heart: 0, kunai: 0, gauntlets: 0 },
	relics: { phantomEdge: false, heartSigil: false, magnet: false },
	passives: { ironSkin: 0, lifeSteal: 0, melee: 0, scavenger: 0, regeneration: 0, critical: 0, quickstep: 0, chakraFlow: 0, vengeance: 0, orbitingStars: 0, shadowClone: 0 },
	shurikenDamage: 1,
	pickupRadius: 28
};

const projectiles = [];
const effects = [];
const clones = [];
const shadowCompanions = [];
const enemies = [];
const dummies = [];
const pickups = [];
const mapObstacles = [];
const mapDecorations = [];
let currentTheme = mapThemes[0];
let teleportAiming = false;
let teleportTarget = { x: world.width / 2, y: world.height / 2 };
let shopOpen = false;
let lastEnemySpawn = -4200;
let cooldowns = { shuriken: 0, smoke: 0, clone: 0, punch: 0, kick: 0, flyingKick: 0, flameArc: 0, secretPulse: 0, chakraBurst: 0 };
let nextRegenerationAt = 0;
let message = '';
let messageUntil = 0;
let campaignPhase = 1;
let phaseKills = 0;
let phaseTransitionAt = 0;
let campaignComplete = false;
let phaseUIState = '';
const virtualKeys = new Set();
const analogInput = { x: 0, y: 0 };
let frameScale = 1;
let gameCanvas;
let compactHud = false;
let shopCategory = 'powers';
let shopPage = 0;
let rankingOpen = false;
let leaderboardEntries = [];
let rankingError = '';
let lastRunScore = 0;
let runRecorded = false;
const saveKey = 'ninjaArcadeSave';
const saveVersion = 1;
let lastAutoSaveAt = 0;

const directionVectors = {
	up: { x: 0, y: -1 },
	down: { x: 0, y: 1 },
	left: { x: -1, y: 0 },
	right: { x: 1, y: 0 }
};


// ============================================
// INICIALIZAÇÃO E LOOP PRINCIPAL
// ============================================

function setup() {
	const canvas = createCanvas(width, height);
	canvas.parent('game');
	canvas.elt.setAttribute('aria-label', 'Arena de ninja vista de cima. Use o joystick virtual, WASD ou as setas para jogar.');
	canvas.elt.setAttribute('role', 'img');
	canvas.elt.setAttribute('tabindex', '0');
	canvas.elt.setAttribute('aria-describedby', 'keyboard-hint');
	gameCanvas = canvas.elt;
	leaderboardEntries = readLeaderboard();
	updateCanvasLayout();
	generatePhaseContent();
	loadProgress(false);
	window.addEventListener('resize', updateCanvasLayout);
	window.addEventListener('orientationchange', updateCanvasLayout);
	window.addEventListener('pagehide', () => saveProgress(false));
	const gameFrame = document.querySelector('.game-frame');
	gameFrame.addEventListener('pointerdown', event => {
		if (event.target instanceof Element &&
			(event.target.closest('.touch-controls') || event.target.closest('[data-fullscreen]'))) return;
		gameCanvas.focus({ preventScroll: true });
	});
	document.addEventListener('pointerdown', event => {
		if (!gameFrame.contains(event.target)) {
			if (document.activeElement === gameCanvas) gameCanvas.blur();
		}
	});
	window.addEventListener('blur', clearMovementInput);
	document.addEventListener('visibilitychange', () => {
		if (document.hidden) clearMovementInput();
	});
	window.addEventListener('keydown', event => {
		if (isGameActive() && (event.key.startsWith('Arrow') ||
			[' ', 'w', 'a', 's', 'd'].includes(event.key.toLowerCase()))) {
			event.preventDefault();
		}
	}, { capture: true });
	const fullscreenButton = document.querySelector('[data-fullscreen]');
	fullscreenButton.addEventListener('click', toggleFullscreen);
	document.querySelector('[data-ranking]').addEventListener('click', toggleRanking);
	document.querySelector('[data-save]').addEventListener('click', () => saveProgress(true));
	document.querySelector('[data-load]').addEventListener('click', () => loadProgress(true));
	document.addEventListener('fullscreenchange', () => {
		updateCanvasLayout();
		const active = document.fullscreenElement === gameFrame;
		fullscreenButton.textContent = active ? 'SAIR DA TELA CHEIA' : 'TELA CHEIA ↗';
		fullscreenButton.setAttribute('aria-label', active ? 'Sair da tela cheia' : 'Abrir jogo em tela cheia');
	});
}

function clearMovementInput() {
	analogInput.x = 0;
	analogInput.y = 0;
	virtualKeys.clear();
	if (player) {
		player.velocityX = 0;
		player.velocityY = 0;
	}
}

window.ninjaArcadeMove = (x, y) => {
	if (!Number.isFinite(x) || !Number.isFinite(y)) {
		analogInput.x = 0;
		analogInput.y = 0;
		return;
	}
	const magnitude = Math.hypot(x, y);
	const scale = magnitude > 1 ? 1 / magnitude : 1;
	analogInput.x = x * scale;
	analogInput.y = y * scale;
};

function drawHealthMeter(x, y, meterWidth, meterHeight, hp, maxHp) {
	drawMeter(x, y, meterWidth, meterHeight, hp / maxHp, '#f27779');
	if (maxHp <= 100) return;
	stroke('#10181d');
	strokeWeight(2);
	for (let segment = 100; segment < maxHp; segment += 100) {
		const markerX = x + meterWidth * segment / maxHp;
		line(markerX, y - 1, markerX, y + meterHeight + 1);
	}
}

function updateCanvasLayout() {
	compactHud = window.matchMedia('(max-width: 600px), (pointer: coarse) and (orientation: landscape)').matches;
	arena.top = compactHud ? 126 : 96;
}

function updateCamera() {
	camera.x = constrain(player.x - width / 2, 0, world.width - width);
	camera.y = constrain(player.y - height / 2, 0, world.height - height);
}

function draw() {
	const now = millis();
	frameScale = constrain(deltaTime / (1000 / 60), 0, 2);
	if (now - lastAutoSaveAt >= 5000) {
		saveProgress(false);
		lastAutoSaveAt = now;
	}

	background(currentTheme.floor);
	updateDummies(now);
	if (!shopOpen && !rankingOpen && !campaignComplete && !phaseTransitionAt) {
		updatePlayer(now);
		updateEnemies(now);
		updateAutonomousAbilities(now);
		updateProjectiles(now);
		updatePickups(now);
		spawnEnemies(now);
	}
	updateCampaign(now);
	updateCamera();
	push();
	translate(-camera.x, -camera.y);
	drawArena();
	drawDummies(now);
	drawEnemies(now);
	drawPickups(now);
	drawClones(now);
	drawAutonomousAbilities(now);
	drawEffects(now);
	drawProjectiles();
	drawPlayer(now);
	if (teleportAiming) drawTeleportTarget();
	pop();

	drawHud(now);
	if (message && now < messageUntil) drawMessage();
	if (shopOpen) drawShop();
	if (rankingOpen) drawRanking();
	if (campaignComplete && !rankingOpen) drawCampaignOverlay();
	updateCampaignUI();
}


// ============================================
// ARENA E PERSONAGEM
// ============================================

function drawArena() {
	noFill();
	stroke(currentTheme.border);
	strokeWeight(2);
	rect(9, 9, world.width - 18, world.height - 18, 12);

	stroke(currentTheme.grid);
	strokeWeight(1);
	for (let x = 35; x < world.width - 20; x += 42) line(x, 12, x, world.height - 12);
	for (let y = arena.top; y < world.height - 15; y += 42) line(12, y, world.width - 12, y);

	drawMapDecorations();
	drawMapLandmarks();

	for (const obstacle of mapObstacles) {
		if (obstacle.x + obstacle.w / 2 < camera.x - 60 ||
			obstacle.x - obstacle.w / 2 > camera.x + width + 60 ||
			obstacle.y + obstacle.h / 2 < camera.y - 60 ||
			obstacle.y - obstacle.h / 2 > camera.y + height + 60) continue;
		push();
		translate(obstacle.x, obstacle.y);
		noStroke();
		fill(0, 0, 0, 50);
		ellipse(3, obstacle.h / 2, obstacle.w + 8, 12);

		if (obstacle.type === 'pillar') {
			fill(currentTheme.stone);
			ellipse(0, 0, obstacle.w, obstacle.h);
			fill(currentTheme.border);
			ellipse(-3, -3, obstacle.w * 0.55, obstacle.h * 0.55);
		} else if (obstacle.type === 'rock') {
			fill('#263b3b');
			beginShape();
			vertex(-obstacle.w * 0.48, obstacle.h * 0.05);
			vertex(-obstacle.w * 0.32, -obstacle.h * 0.42);
			vertex(obstacle.w * 0.12, -obstacle.h * 0.5);
			vertex(obstacle.w * 0.48, -obstacle.h * 0.12);
			vertex(obstacle.w * 0.35, obstacle.h * 0.4);
			vertex(-obstacle.w * 0.18, obstacle.h * 0.5);
			endShape(CLOSE);
			fill(currentTheme.stone);
			ellipse(-obstacle.w * 0.08, -obstacle.h * 0.12, obstacle.w * 0.44, obstacle.h * 0.32);
		} else if (obstacle.type === 'bamboo') {
			fill('#294d41');
			rectMode(CENTER);
			for (let stalk = -1; stalk <= 1; stalk++) {
				const stalkX = stalk * obstacle.w * 0.27;
				rect(stalkX, 0, obstacle.w * 0.2, obstacle.h, 5);
				stroke('#87a87a');
				strokeWeight(1);
				line(stalkX - obstacle.w * 0.08, -obstacle.h * 0.18, stalkX + obstacle.w * 0.08, -obstacle.h * 0.18);
				line(stalkX - obstacle.w * 0.08, obstacle.h * 0.2, stalkX + obstacle.w * 0.08, obstacle.h * 0.2);
				noStroke();
			}
			fill('#47715a');
			ellipse(-obstacle.w * 0.22, -obstacle.h * 0.38, obstacle.w * 0.65, obstacle.h * 0.3);
			ellipse(obstacle.w * 0.2, -obstacle.h * 0.32, obstacle.w * 0.6, obstacle.h * 0.27);
		} else if (obstacle.type === 'shrine') {
			fill('#29373b');
			rectMode(CENTER);
			rect(0, 5, obstacle.w * 0.7, obstacle.h * 0.58, 4);
			fill(currentTheme.border);
			quad(-obstacle.w * 0.58, -obstacle.h * 0.12, -obstacle.w * 0.32, -obstacle.h * 0.48,
				obstacle.w * 0.32, -obstacle.h * 0.48, obstacle.w * 0.58, -obstacle.h * 0.12);
			fill(currentTheme.accent);
			rect(0, 4, 4, obstacle.h * 0.25, 2);
		} else {
			fill(currentTheme.stone);
			rectMode(CENTER);
			rect(0, 0, obstacle.w, obstacle.h, 5);
			stroke(currentTheme.border);
			strokeWeight(2);
			line(-obstacle.w / 2 + 5, -obstacle.h / 2 + 5, obstacle.w / 2 - 5, obstacle.h / 2 - 5);
			line(obstacle.w / 2 - 5, -obstacle.h / 2 + 5, -obstacle.w / 2 + 5, obstacle.h / 2 - 5);
			rectMode(CORNER);
		}
		pop();
	}

	stroke(currentTheme.border);
	strokeWeight(3);
	for (const x of [25, world.width - 25]) {
		for (const y of [25, world.height - 25]) {
			line(x - 7, y, x + 7, y);
			line(x, y - 7, x, y + 7);
		}
	}
}

function drawMapDecorations() {
	for (const detail of mapDecorations) {
		if (detail.x < camera.x - 35 || detail.x > camera.x + width + 35 ||
			detail.y < camera.y - 35 || detail.y > camera.y + height + 35) continue;
		push();
		translate(detail.x, detail.y);
		rotate(detail.rotation);
		noStroke();

		if (detail.type === 'moss') {
			fill('#142823');
			ellipse(0, 0, 46 * detail.scale, 26 * detail.scale);
			fill('#315245');
			ellipse(-9 * detail.scale, -3 * detail.scale, 23 * detail.scale, 15 * detail.scale);
			ellipse(10 * detail.scale, 4 * detail.scale, 24 * detail.scale, 14 * detail.scale);
			fill(currentTheme.accent + '55');
			circle(-10 * detail.scale, -4 * detail.scale, 4 * detail.scale);
			circle(9 * detail.scale, 4 * detail.scale, 4 * detail.scale);
		} else if (detail.type === 'rubble') {
			fill('#17282c');
			ellipse(-10 * detail.scale, 2 * detail.scale, 20 * detail.scale, 13 * detail.scale);
			ellipse(6 * detail.scale, -4 * detail.scale, 16 * detail.scale, 12 * detail.scale);
			ellipse(16 * detail.scale, 5 * detail.scale, 11 * detail.scale, 8 * detail.scale);
			fill(currentTheme.stone);
			ellipse(-11 * detail.scale, -1, 8 * detail.scale, 5 * detail.scale);
			ellipse(5 * detail.scale, -7 * detail.scale, 7 * detail.scale, 4 * detail.scale);
		} else {
			noFill();
			stroke(currentTheme.border + '77');
			strokeWeight(2);
			line(-18 * detail.scale, -6 * detail.scale, -6 * detail.scale, 3 * detail.scale);
			line(-6 * detail.scale, 3 * detail.scale, 4 * detail.scale, -9 * detail.scale);
			line(4 * detail.scale, -9 * detail.scale, 19 * detail.scale, 3 * detail.scale);
		}
		pop();
	}
}

function drawMapLandmarks() {
	const landmarks = [
		{ x: 350, y: 250 },
		{ x: 1050, y: 270 },
		{ x: 350, y: 620 },
		{ x: 1050, y: 610 },
		{ x: 700, y: 410 }
	];
	for (const landmark of landmarks) {
		push();
		translate(landmark.x, landmark.y);
		noFill();
		stroke(currentTheme.accent + '66');
		strokeWeight(3);
		circle(0, 0, 112);
		circle(0, 0, 74);
		circle(0, 0, 36);
		line(-60, 0, 60, 0);
		line(0, -60, 0, 60);
		noStroke();
		fill(currentTheme.accent + '44');
		beginShape();
		vertex(0, -21);
		vertex(21, 0);
		vertex(0, 21);
		vertex(-21, 0);
		endShape(CLOSE);
		pop();
	}
}

function generatePhaseContent() {
	currentTheme = mapThemes[(campaignPhase - 1) % mapThemes.length];
	mapObstacles.length = 0;
	mapDecorations.length = 0;
	dummies.length = 0;
	pickups.length = 0;

	generateMapObstacles();
	generateMapDecorations();

	const dummyCount = Math.min(3, 1 + Math.floor((campaignPhase - 1) / 12));
	for (let i = 0; i < dummyCount; i++) {
		const spot = findOpenMapSpot(105);
		dummies.push({ x: spot.x, y: spot.y, hp: 3, maxHp: 3, hitUntil: 0, respawnAt: 0, rewardClaimed: false });
	}

	const pickupCount = campaignPhase % 3 === 0 ? 2 : 1;
	for (let i = 0; i < pickupCount; i++) addPickup(Math.random() < 0.58 ? 'potion' : 'coin');
	if (campaignPhase % 3 === 0 || campaignPhase % 10 === 0 || Math.random() < 0.35) addPickup('chest');
	if (campaignPhase % 5 === 0) addPickup('scroll', true);
	if (campaignPhase % 7 === 0) addPickup('starRelic', true);
	if (campaignPhase % 9 === 0) addPickup('cloneScroll', true);
}

function mapObstacleTargetCount(phase = campaignPhase) {
	return Math.min(42, 34 + Math.floor((phase - 1) / 5));
}

function generateMapObstacles(targetCount = mapObstacleTargetCount()) {
	let attempts = 0;
	while (mapObstacles.length < targetCount && attempts < targetCount * 35) {
		attempts += 1;
		const obstacle = {
			x: random(85, world.width - 85),
			y: random(arena.top + 44, world.height - 55),
			w: random(30, 62),
			h: random(26, 56),
			type: random(['rock', 'crate', 'pillar', 'bamboo', 'shrine'])
		};
		if (Math.hypot(obstacle.x - player.x, obstacle.y - player.y) < 110) continue;
		if (mapObstacles.some(other => Math.abs(other.x - obstacle.x) < (other.w + obstacle.w) / 2 + 22 &&
			Math.abs(other.y - obstacle.y) < (other.h + obstacle.h) / 2 + 22)) continue;
		if (dummies.some(dummy => Math.abs(dummy.x - obstacle.x) < obstacle.w / 2 + 28 &&
			Math.abs(dummy.y - obstacle.y) < obstacle.h / 2 + 28)) continue;
		if (pickups.some(pickup => Math.abs(pickup.x - obstacle.x) < obstacle.w / 2 + 22 &&
			Math.abs(pickup.y - obstacle.y) < obstacle.h / 2 + 22)) continue;
		mapObstacles.push(obstacle);
	}
}

function generateMapDecorations() {
	const detailCount = 112;
	let attempts = 0;
	while (mapDecorations.length < detailCount && attempts < detailCount * 20) {
		attempts += 1;
		const detail = {
			x: random(arena.left + 24, arena.right - 24),
			y: random(arena.top + 24, arena.bottom - 24),
			type: random(['moss', 'rubble', 'crack']),
			scale: random(0.9, 1.5),
			rotation: random(TWO_PI)
		};
		if (Math.hypot(detail.x - player.x, detail.y - player.y) < 70) continue;
		if (mapObstacles.some(obstacle =>
			Math.abs(obstacle.x - detail.x) < obstacle.w / 2 + 25 &&
			Math.abs(obstacle.y - detail.y) < obstacle.h / 2 + 25)) continue;
		mapDecorations.push(detail);
	}
}

function findOpenMapSpot(minPlayerDistance) {
	for (let attempt = 0; attempt < 70; attempt++) {
		const spot = {
			x: random(arena.left + 35, arena.right - 35),
			y: random(arena.top + 30, arena.bottom - 30)
		};
		if (Math.hypot(spot.x - player.x, spot.y - player.y) < minPlayerDistance) continue;
		if (isMapBlocked(spot.x, spot.y, 20)) continue;
		if (dummies.some(dummy => Math.hypot(dummy.x - spot.x, dummy.y - spot.y) < 55)) continue;
		if (pickups.some(pickup => Math.hypot(pickup.x - spot.x, pickup.y - spot.y) < 35)) continue;
		return spot;
	}
	return { x: world.width / 2, y: Math.max(arena.top + 30, world.height / 2) };
}

function addPickup(type, hidden) {
	const spot = findOpenMapSpot(65);
	pickups.push({ type, x: spot.x, y: spot.y, hidden: Boolean(hidden), phase: random(TWO_PI) });
}

function isMapBlocked(x, y, radius) {
	return mapObstacles.some(obstacle =>
		Math.abs(x - obstacle.x) < obstacle.w / 2 + radius &&
		Math.abs(y - obstacle.y) < obstacle.h / 2 + radius
	);
}

function moveOnMap(entity, dx, dy, radius) {
	const nextX = constrain(entity.x + dx, arena.left + radius, arena.right - radius);
	const nextY = constrain(entity.y + dy, arena.top + radius, arena.bottom - radius);
	if (!isMapBlocked(nextX, entity.y, radius)) entity.x = nextX;
	if (!isMapBlocked(entity.x, nextY, radius)) entity.y = nextY;
}

function hasClearPath(x1, y1, x2, y2) {
	const distance = Math.hypot(x2 - x1, y2 - y1);
	const steps = Math.ceil(distance / 8);
	for (let step = 1; step < steps; step++) {
		const progress = step / steps;
		if (isMapBlocked(x1 + (x2 - x1) * progress, y1 + (y2 - y1) * progress, 2)) return false;
	}
	return true;
}

function updatePlayer(now) {
	if (shopOpen || rankingOpen) return;

	let moveX = analogInput.x;
	let moveY = analogInput.y;

	if (isControlDown(LEFT_ARROW, 65)) moveX -= 1;
	if (isControlDown(RIGHT_ARROW, 68)) moveX += 1;
	if (isControlDown(UP_ARROW, 87)) moveY -= 1;
	if (isControlDown(DOWN_ARROW, 83)) moveY += 1;

	const inputLength = Math.hypot(moveX, moveY);
	if (inputLength > 1) {
		moveX /= inputLength;
		moveY /= inputLength;
	}

	if (teleportAiming && (moveX !== 0 || moveY !== 0)) {
		const target = { x: teleportTarget.x, y: teleportTarget.y };
		moveOnMap(target, moveX * 4 * frameScale, moveY * 4 * frameScale, 18);
		teleportTarget = target;
	} else {
		const moving = inputLength > 0.001;
		const targetVelocityX = moving ? moveX * player.speed * (1 + player.passives.quickstep * 0.06) : 0;
		const targetVelocityY = moving ? moveY * player.speed * (1 + player.passives.quickstep * 0.06) : 0;
		const smoothing = 1 - Math.pow(moving ? 0.72 : 0.55, frameScale);
		player.velocityX += (targetVelocityX - player.velocityX) * smoothing;
		player.velocityY += (targetVelocityY - player.velocityY) * smoothing;
		if (moving) {
			const targetAngle = Math.atan2(moveY, moveX);
			const angleDelta = Math.atan2(Math.sin(targetAngle - player.facingAngle), Math.cos(targetAngle - player.facingAngle));
			player.facingAngle += angleDelta * (1 - Math.pow(0.76, frameScale));
			player.direction = directionFromVector(moveX, moveY);
		}
		if (Math.abs(player.velocityX) > 0.01 || Math.abs(player.velocityY) > 0.01) {
			moveOnMap(player, player.velocityX * frameScale, player.velocityY * frameScale, 15);
			player.lastMove = now;
		}
	}
}

function drawPlayer(now) {
	const moving = now - player.lastMove < 140;
	const bob = moving ? Math.sin(now / 55) * 1.5 : 0;
	const blinking = now < player.invulnerableUntil && Math.floor(now / 65) % 2 === 0;

	if (blinking) return;

	push();
	translate(player.x, player.y + bob);
	if (compactHud) scale(1.12);
	noStroke();

	// Armadura ninja de ficção científica, vista de cima.
	fill(0, 0, 0, 55);
	ellipse(2, 15, 32, 13);
	fill('#111c2c');
	ellipse(0, 5, 28, 29);
	fill('#263d50');
	rect(-9, 0, 18, 19, 5);
	fill('#31d6c6');
	rect(-7, 7, 14, 3, 1);
	fill('#172638');
	ellipse(0, -8, 28, 25);
	fill('#31d6c6');
	rect(-9, -10, 18, 6, 3);
	fill('#d4fff2');
	rect(-5, -9, 6, 2, 1);
	fill('#546b7d');
	ellipse(-12, 3, 6, 11);
	ellipse(12, 3, 6, 11);
	pop();
	drawFacingMarker(player.x, player.y + bob, player.facingAngle, '#f0a85e', compactHud ? 1.12 : 1);
}


// ============================================
// BONECOS DE TREINO
// ============================================

function updateDummies(now) {
	for (const dummy of dummies) {
		if (dummy.respawnAt && now >= dummy.respawnAt) {
			dummy.hp = dummy.maxHp;
			dummy.respawnAt = 0;
		}
	}
}

function drawDummies(now) {
	for (const dummy of dummies) {
		if (dummy.respawnAt) continue;

		const flashing = now < dummy.hitUntil;
		push();
		translate(dummy.x, dummy.y);
		noStroke();

		// Base de madeira e braços vistos de cima.
		fill('#121c20');
		ellipse(2, 20, 42, 16);
		fill(flashing ? '#f2d29a' : '#9a6844');
		rectMode(CENTER);
		rect(0, 8, 14, 30, 4);
		rect(0, -5, 43, 9, 4);
		circle(0, -15, 21);

		// Alvo pintado no colete.
		fill('#e6d3ac');
		circle(0, 5, 19);
		fill('#bc5961');
		circle(0, 5, 11);
		fill('#f3d996');
		circle(0, 5, 4);
		rectMode(CORNER);

		// Barra de vida curta sob cada boneco.
		fill('#182326');
		rect(-18, 27, 36, 4, 2);
		fill(dummy.hp === 1 ? '#ed8871' : '#8bd5a7');
		rect(-18, 27, 36 * dummy.hp / dummy.maxHp, 4, 2);
		pop();
	}
}

function damageDummy(dummy, now, amount = player.damage) {
	dummy.hp -= amount;
	dummy.hitUntil = now + 180;
	effects.push({ type: 'spark', x: dummy.x, y: dummy.y, starts: now, duration: 260 });

	if (dummy.hp <= 0) {
		dummy.respawnAt = now + 2200;
		if (!dummy.rewardClaimed) {
			dummy.rewardClaimed = true;
			player.score += 5;
			player.coins += player.passives.scavenger;
			gainXp(5);
			showMessage('Alvo destruído! +5 XP');
		} else {
			showMessage('Alvo de treino: recompensa já coletada nesta fase.');
		}
	}
}

function updatePickups(now) {
	for (let i = pickups.length - 1; i >= 0; i--) {
		const pickup = pickups[i];
		if (Math.hypot(pickup.x - player.x, pickup.y - player.y) > player.pickupRadius) continue;
		pickups.splice(i, 1);
		collectPickup(pickup, now);
	}
}

function collectPickup(pickup, now) {
	if (pickup.type === 'potion') {
		const restored = Math.min(45 + player.passives.scavenger * 3, player.maxHp - player.hp);
		player.hp += restored;
		player.score += 25;
		showMessage(restored > 0 ? `Poção: +${restored} de vida.` : 'Poção coletada; vida já está cheia.');
	} else if (pickup.type === 'coin') {
		const coins = 8 + Math.floor(Math.random() * 8) + player.passives.scavenger * 2;
		player.coins += coins;
		player.score += 15;
		showMessage(`Fragmentos coletados: +${coins} moedas.`);
	} else if (pickup.type === 'chest') {
		openTreasureChest(now);
	} else if (pickup.type === 'scroll') {
		player.unlocked.secretPulse = true;
		player.score += 100;
		showMessage('Habilidade secreta: Pulso das Sombras (G) desbloqueada!');
	} else if (pickup.type === 'starRelic') {
		if (player.passives.orbitingStars < 3) {
			player.passives.orbitingStars += 1;
			player.score += 120;
			showMessage(`Relíquia do firmamento! ${player.passives.orbitingStars} estrela(s) ninja orbitando.`);
		} else {
			player.coins += 20;
			showMessage('Relíquia repetida: +20 moedas.');
		}
	} else if (pickup.type === 'cloneScroll') {
		if (player.passives.shadowClone < 3) {
			player.passives.shadowClone += 1;
			shadowCompanions.push({ phase: random(TWO_PI), attackAt: 0 });
			player.score += 120;
			showMessage(`Pergaminho da sombra! ${player.passives.shadowClone} clone(s) lutam ao seu lado.`);
		} else {
			player.coins += 20;
			showMessage('Pergaminho repetido: +20 moedas.');
		}
	}
}

function openTreasureChest(now) {
	const coins = 18 + Math.floor(Math.random() * 18) + player.passives.scavenger * 2;
	player.coins += coins;
	player.score += 100;
	const relics = [
		{ id: 'phantomEdge', name: 'Lâmina Fantasma', effect: () => { player.damage += 1; } },
		{ id: 'heartSigil', name: 'Selo do Guardião', effect: () => { player.maxHp += 50; player.hp += 50; } },
		{ id: 'magnet', name: 'Ímã de Ki', effect: () => { player.pickupRadius += 36; } }
	].filter(relic => !player.relics[relic.id]);

	if (relics.length && Math.random() < 0.7) {
		const relic = random(relics);
		player.relics[relic.id] = true;
		relic.effect();
		showMessage(`Baú: ${relic.name} exclusivo + ${coins} moedas!`);
	} else {
		const restored = Math.min(35, player.maxHp - player.hp);
		player.hp += restored;
		player.coins += 12;
		showMessage(`Baú aberto: +${coins + 12} moedas e +${restored} vida.`);
	}
	effects.push({ type: 'spark', x: player.x, y: player.y, starts: now, duration: 420 });
}

function drawPickups(now) {
	for (const pickup of pickups) {
		const distance = Math.hypot(pickup.x - player.x, pickup.y - player.y);
		if (pickup.hidden && distance > 105) continue;

		const bob = Math.sin(now / 170 + pickup.phase) * 3;
		push();
		translate(pickup.x, pickup.y + bob);
		noStroke();
		fill(currentTheme.accent + '44');
		circle(0, 0, 34 + Math.sin(now / 210 + pickup.phase) * 3);

		if (pickup.type === 'potion') {
			fill('#dcebe5');
			rectMode(CENTER);
			rect(0, 1, 13, 19, 4);
			fill('#f27779');
			rect(0, 5, 9, 9, 3);
			fill('#e4c78c');
			rect(0, -11, 8, 5, 2);
		} else if (pickup.type === 'chest') {
			fill('#8d5739');
			rectMode(CENTER);
			rect(0, 3, 23, 16, 3);
			fill('#dba45e');
			rect(0, -5, 23, 7, 3);
			fill('#ffe39a');
			rect(0, 3, 4, 7, 2);
		} else if (pickup.type === 'scroll') {
			fill('#b9a2ff');
			quad(0, -12, 9, -3, 0, 12, -9, 3);
			fill('#f4edff');
			circle(0, 0, 5);
		} else if (pickup.type === 'starRelic') {
			fill('#f4d477');
			beginShape();
			for (let point = 0; point < 8; point++) {
				const angle = point * TWO_PI / 8;
				const radius = point % 2 === 0 ? 13 : 5;
				vertex(Math.cos(angle) * radius, Math.sin(angle) * radius);
			}
			endShape(CLOSE);
			fill('#fff5c3');
			circle(0, 0, 4);
		} else if (pickup.type === 'cloneScroll') {
			fill('#d4c3ff');
			ellipse(-4, 0, 12, 17);
			ellipse(5, 0, 12, 17);
		} else {
			fill('#f0c77c');
			circle(0, 0, 17);
			fill('#fff1b7');
			circle(0, 0, 9);
		}
		rectMode(CORNER);
		pop();
	}
}


// ============================================
// INIMIGOS E PROGRESSÃO
// ============================================

function enemiesRequiredForPhase(phase) {
	return 3 + Math.floor((phase - 1) / 10);
}

function spawnEnemies(now) {
	const maxEnemies = Math.min(8, 2 + Math.floor(campaignPhase / 7));
	const interval = Math.max(1050, 4200 - campaignPhase * 55);
	const remaining = enemiesRequiredForPhase(campaignPhase) - phaseKills;
	if (remaining <= 0 || enemies.length >= Math.min(maxEnemies, remaining) ||
		now - lastEnemySpawn < interval) return;

	let x;
	let y;
	for (let attempt = 0; attempt < 16; attempt++) {
		const angle = random(TWO_PI);
		const distance = random(220, 320);
		x = constrain(player.x + Math.cos(angle) * distance, arena.left + 20, arena.right - 20);
		y = constrain(player.y + Math.sin(angle) * distance, arena.top + 20, arena.bottom - 20);
		if (Math.hypot(x - player.x, y - player.y) > 125 && !isMapBlocked(x, y, 20)) break;
	}

	const isBoss = campaignPhase % 10 === 0 && phaseKills === 0 && enemies.length === 0;
	const baseHp = 3 + Math.floor((campaignPhase - 1) / 12);
	const isFinalBoss = isBoss && campaignPhase === campaignLength;
	const type = isBoss ? 'guardian' : ['stalker', 'skirmisher', 'brute'][
		Math.floor(Math.random() * Math.min(3, 1 + Math.floor(campaignPhase / 4)))
	];
	const hp = baseHp + (type === 'brute' ? 3 : 0) +
		(isBoss ? 5 + Math.floor(campaignPhase / 10) + (isFinalBoss ? 8 : 0) : 0);
	enemies.push({
		x, y, hp, maxHp: hp, isBoss, isFinalBoss, type,
		speed: isBoss
			? Math.min(isFinalBoss ? 1.05 : 0.92, 0.65 + campaignPhase * 0.008)
			: Math.min(type === 'stalker' ? 1.65 : 1.25, 0.65 + campaignPhase * 0.012 + Math.random() * 0.2),
		aggro: false,
		aggroRange: isBoss ? 470 : type === 'stalker' ? 365 : type === 'skirmisher' ? 310 : 275,
		attackAt: 0,
		chargeAt: isBoss ? now + 2600 : 0,
		chargeUntil: 0,
		chargeVector: null,
		stunnedUntil: 0,
		hitUntil: 0,
		phase: Math.random() * TWO_PI
	});
	lastEnemySpawn = now;
}

function updateEnemies(now) {
	for (const enemy of enemies) {
		const dx = player.x - enemy.x;
		const dy = player.y - enemy.y;
		const distance = Math.hypot(dx, dy) || 1;

		if (now < enemy.stunnedUntil) continue;
		if (!enemy.aggro && distance <= enemy.aggroRange) enemy.aggro = true;
		else if (enemy.aggro && !enemy.isBoss && distance > enemy.aggroRange + 120) enemy.aggro = false;
		if (!enemy.aggro) {
			moveOnMap(enemy,
				Math.cos(now / 900 + enemy.phase) * 0.25 * frameScale,
				Math.sin(now / 900 + enemy.phase) * 0.25 * frameScale,
				18);
			continue;
		}

		if (enemy.isBoss && !enemy.chargeUntil && now >= enemy.chargeAt) {
			enemy.chargeVector = { x: dx / distance, y: dy / distance };
			enemy.chargeUntil = now + 550;
			enemy.chargeAt = now + 4100;
			effects.push({
				type: 'telegraph',
				x: enemy.x,
				y: enemy.y,
				angle: Math.atan2(dy, dx),
				starts: now,
				duration: 550
			});
		}

		if (enemy.isBoss && enemy.chargeUntil && now < enemy.chargeUntil) {
			moveOnMap(enemy, enemy.chargeVector.x * 2.8 * frameScale, enemy.chargeVector.y * 2.8 * frameScale, 18);
		} else if (distance > 28) {
			if (enemy.chargeUntil) enemy.chargeUntil = 0;
			const wobble = enemy.type === 'skirmisher' ? Math.sin(now / 170 + enemy.phase) * 0.75 : 0;
			moveOnMap(enemy,
				(dx / distance - dy / distance * wobble) * enemy.speed * frameScale,
				(dy / distance + dx / distance * wobble) * enemy.speed * frameScale,
				18);
		} else if (now >= enemy.attackAt && now >= player.invulnerableUntil &&
			hasClearPath(enemy.x, enemy.y, player.x, player.y)) {
			if (enemy.chargeUntil) enemy.chargeUntil = 0;
			if (player.passives.ironSkin > 0 && Math.random() < player.passives.ironSkin * 0.04) {
				enemy.attackAt = now + 950;
				showMessage('A Pele de Ferro bloqueou o golpe!');
				continue;
			}
			player.hp -= Math.max(4, 12 * (1 - player.passives.ironSkin * 0.1));
			player.invulnerableUntil = now + 650;
			enemy.attackAt = now + 950;
			effects.push({ type: 'spark', x: player.x, y: player.y, starts: now, duration: 240 });

			if (player.hp <= 0) {
				recordRunScore();
				restartCampaign();
				player.invulnerableUntil = now + 1800;
				toggleRanking();
				showMessage(`Derrotado! Pontuação ${lastRunScore}; campanha e melhorias reiniciadas.`);
				break;
			}
		}
	}
}

function updateAutonomousAbilities(now) {
	if (player.passives.regeneration && now >= nextRegenerationAt) {
		player.hp = Math.min(player.maxHp, player.hp + player.passives.regeneration);
		nextRegenerationAt = now + 1200;
	}

	if (player.passives.orbitingStars) {
		const count = player.passives.orbitingStars;
		for (let star = 0; star < count; star++) {
			const angle = now / 420 + star * TWO_PI / count;
			const x = player.x + Math.cos(angle) * 38;
			const y = player.y + Math.sin(angle) * 25;
			const target = enemies.find(enemy =>
				Math.hypot(enemy.x - x, enemy.y - y) < 18 && now >= (enemy.nextStarHitAt || 0));
			if (target) {
				target.nextStarHitAt = now + 620;
				damageEnemy(target, now, player.damage * 0.7, target.isBoss ? 100 : 180);
				effects.push({ type: 'spark', x, y, starts: now, duration: 180 });
			}
		}
	}

	for (let i = shadowCompanions.length - 1; i >= player.passives.shadowClone; i--) {
		shadowCompanions.splice(i, 1);
	}
	for (let i = 0; i < shadowCompanions.length; i++) {
		const companion = shadowCompanions[i];
		if (now < companion.attackAt) continue;
		const target = enemies.reduce((nearest, enemy) =>
			!nearest || Math.hypot(enemy.x - player.x, enemy.y - player.y) <
				Math.hypot(nearest.x - player.x, nearest.y - player.y) ? enemy : nearest, null);
		if (!target || Math.hypot(target.x - player.x, target.y - player.y) > 400) continue;
		const angle = Math.atan2(target.y - player.y, target.x - player.x);
		effects.push({ type: 'spark', x: target.x, y: target.y, starts: now, duration: 240 });
		damageEnemy(target, now, player.damage * 0.8, target.isBoss ? 100 : 260);
		companion.attackAt = now + Math.max(850, 1500 - shadowCompanions.length * 130);
		companion.direction = directionFromVector(Math.cos(angle), Math.sin(angle));
	}
}

function drawAutonomousAbilities(now) {
	const starCount = player.passives.orbitingStars;
	for (let star = 0; star < starCount; star++) {
		const angle = now / 420 + star * TWO_PI / starCount;
		const x = player.x + Math.cos(angle) * 38;
		const y = player.y + Math.sin(angle) * 25;
		push();
		translate(x, y);
		rotate(angle);
		noStroke();
		fill('#fff0a8');
		beginShape();
		for (let point = 0; point < 8; point++) {
			const radius = point % 2 === 0 ? 10 : 4;
			vertex(Math.cos(point * QUARTER_PI) * radius, Math.sin(point * QUARTER_PI) * radius);
		}
		endShape(CLOSE);
		pop();
	}

	for (let i = 0; i < shadowCompanions.length; i++) {
		const companion = shadowCompanions[i];
		const angle = now / 850 + i * TWO_PI / Math.max(1, shadowCompanions.length);
		const x = player.x + Math.cos(angle) * 34;
		const y = player.y + Math.sin(angle) * 24;
		drawNinjaAt(x, y, companion.direction || 'up', true);
	}
}

function drawEnemies(now) {
	for (const enemy of enemies) {
		const flashing = now < enemy.hitUntil;
		const pulse = Math.sin(now / 130 + enemy.phase) * 2;
		push();
		translate(enemy.x, enemy.y);
		if (compactHud) scale(1.12);
		noStroke();
		fill(0, 0, 0, 70);
		ellipse(2, 14, 33, 13);
		const enemyColor = enemy.isBoss ? '#56364b' : enemy.type === 'brute' ? '#493d32' :
			enemy.type === 'skirmisher' ? '#284744' : '#28364b';
		fill(flashing ? '#fff1c1' : enemyColor);
		ellipse(0, 0, enemy.isBoss ? 46 : enemy.type === 'brute' ? 36 : 30, enemy.isBoss ? 46 : enemy.type === 'brute' ? 36 : 30);
		fill('#121b29');
		ellipse(0, 0, enemy.isBoss ? 30 : 21, enemy.isBoss ? 30 : 21);
		fill(flashing ? '#ffffff' : enemy.isBoss ? '#ff9d67' : enemy.type === 'brute' ? '#e5a15e' :
			enemy.type === 'skirmisher' ? '#69dfc2' : '#ff6b73');
		circle(0, 0, (enemy.isBoss ? 16 : 10) + pulse);
		fill('#ffc1a8');
		circle(0, 0, enemy.isBoss ? 6 : 4);

		fill('#111c20');
		rectMode(CENTER);
		const barWidth = enemy.isBoss ? 44 : 34;
		const barY = enemy.isBoss ? 31 : 24;
		rect(0, barY, barWidth, 4, 2);
		fill(enemy.isBoss ? '#f39b67' : '#f27779');
		rect(-barWidth / 2, barY, barWidth * enemy.hp / enemy.maxHp, 4, 2);
		if (enemy.isBoss) {
			fill('#ffc18e');
			textAlign(CENTER, CENTER);
			textStyle(BOLD);
			textSize(8);
			text(enemy.isFinalBoss ? 'GUARDIÃO FINAL' : 'GUARDIÃO', 0, -31);
		}
		rectMode(CORNER);
		pop();
	}
}

function damageEnemy(enemy, now, amount = player.damage, stunDuration = 0) {
	if (player.passives.vengeance && player.hp / player.maxHp < 0.45) {
		amount *= 1 + player.passives.vengeance * 0.12;
	}
	const critical = player.passives.critical > 0 && Math.random() < player.passives.critical * 0.08;
	if (critical) amount *= 1.8;
	enemy.hp -= amount;
	enemy.hitUntil = now + (critical ? 280 : 170);
	enemy.stunnedUntil = Math.max(enemy.stunnedUntil, now + stunDuration);
	effects.push({ type: 'spark', x: enemy.x, y: enemy.y, starts: now, duration: 260 });
	if (critical) effects.push({ type: 'critical', x: enemy.x, y: enemy.y - 20, starts: now, duration: 480 });

	if (enemy.hp <= 0) {
		enemies.splice(enemies.indexOf(enemy), 1);
		player.score += enemy.isBoss ? 250 : 30;
		player.coins += (enemy.isBoss ? 18 : 6) + player.passives.scavenger * 2;
		player.hp = Math.min(player.maxHp, player.hp + player.passives.lifeSteal * (enemy.isBoss ? 8 : 3));
		gainXp(10);
		phaseKills += 1;
		if (!enemy.isBoss && Math.random() < 0.13) addPickup(Math.random() < 0.5 ? 'potion' : 'coin');
		const required = enemiesRequiredForPhase(campaignPhase);
		if (phaseKills >= required && enemies.length === 0) {
			player.score += campaignPhase * 25;
			phaseTransitionAt = now + 1900;
			showMessage(enemy.isBoss
				? `Guardião derrotado! +12 moedas bônus · ${campaignPhase === campaignLength ? 'A lenda é sua!' : 'Próxima fase em breve.'}`
				: campaignPhase === campaignLength
					? 'FASE 50 CONCLUÍDA! A lenda é sua.'
					: `Fase ${campaignPhase} concluída! Próxima fase em breve.`);
		} else {
			showMessage(enemy.isBoss
				? 'Guardião derrotado! +10 XP · +18 moedas (bônus incluído)'
				: 'Drone destruído! +10 XP · +6 moedas');
		}
	}
}

function updateCampaign(now) {
	if (shopOpen || rankingOpen) return;
	if (!phaseTransitionAt || now < phaseTransitionAt) return;

	phaseTransitionAt = 0;
	if (campaignPhase >= campaignLength) {
		campaignComplete = true;
		recordRunScore();
		leaderboardEntries = readLeaderboard();
		return;
	}

	campaignPhase += 1;
	phaseKills = 0;
	enemies.length = 0;
	projectiles.length = 0;
	generatePhaseContent();
	lastEnemySpawn = now - Math.max(1050, 4200 - campaignPhase * 55);
	if (campaignPhase % 10 === 0) {
		showMessage(`Fase ${campaignPhase}: GUARDIÃO DETECTADO!`);
	} else {
		showMessage(`Fase ${campaignPhase}. Drones detectados!`);
	}
}

function updateCampaignUI() {
	const phaseLabel = document.getElementById('phase-label');
	const phaseKillsLabel = document.getElementById('phase-kills');
	const progressBar = document.getElementById('phase-progress');
	const progressTrack = document.querySelector('.campaign-track');
	if (!phaseLabel || !phaseKillsLabel || !progressBar || !progressTrack) return;

	const required = enemiesRequiredForPhase(campaignPhase);
	const phaseText = campaignComplete ? 'LENDÁRIO' : `FASE ${String(campaignPhase).padStart(2, '0')}`;
	const progress = Math.min(phaseKills, required);
	const state = `${phaseText}:${progress}/${required}`;
	if (state === phaseUIState) return;

	phaseUIState = state;
	phaseLabel.innerHTML = campaignComplete
		? 'CAMPANHA <span>CONCLUÍDA</span>'
		: `${phaseText} <span>/ ${campaignLength}</span>`;
	phaseKillsLabel.textContent = campaignComplete
		? '50 / 50 FASES'
		: `${progress} / ${required} DRONES`;
	progressBar.style.width = `${progress / required * 100}%`;
	progressTrack.setAttribute('aria-valuemax', required);
	progressTrack.setAttribute('aria-valuenow', progress);
}

function drawCampaignOverlay() {
	push();
	noStroke();
	fill(5, 10, 15, 225);
	rect(0, 0, width, height);
	textAlign(CENTER, CENTER);
	fill('#55e0c3');
	textStyle(BOLD);
	textSize(15);
	text('CAMPANHA CONCLUÍDA', width / 2, height / 2 - 43);
	fill('#f0eee7');
	textSize(35);
	text('VOCÊ É UMA LENDA', width / 2, height / 2);
	fill('#b5c3c0');
	textStyle(NORMAL);
	textSize(13);
	text('50 FASES DOMINADAS  ·  R PARA JOGAR DE NOVO', width / 2, height / 2 + 42);
	pop();
}

function readLeaderboard() {
	try {
		const stored = localStorage.getItem('ninjaArcadeLeaderboard');
		if (!stored) return [];
		const entries = JSON.parse(stored);
		if (!Array.isArray(entries)) throw new Error('Formato de classificação inválido.');
		return entries.filter(entry => entry && Number.isFinite(entry.score) && typeof entry.date === 'string')
			.sort((a, b) => b.score - a.score)
			.slice(0, 10);
	} catch (error) {
		rankingError = 'Não foi possível carregar a classificação local.';
		console.error(rankingError, error);
		return [];
	}
}

function saveProgress(showFeedback) {
	const saveStatus = document.getElementById('save-status');
	try {
		const snapshot = {
			version: saveVersion,
			savedAt: Date.now(),
			player: JSON.parse(JSON.stringify(player)),
			campaignPhase,
			phaseKills,
			campaignComplete,
			mapObstacles: JSON.parse(JSON.stringify(mapObstacles)),
			mapDecorations: JSON.parse(JSON.stringify(mapDecorations)),
			dummies: JSON.parse(JSON.stringify(dummies)),
			pickups: JSON.parse(JSON.stringify(pickups)),
			runRecorded,
			lastRunScore
		};
		localStorage.setItem(saveKey, JSON.stringify(snapshot));
		if (saveStatus) saveStatus.textContent = `SALVO ${new Date(snapshot.savedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
		if (showFeedback) showMessage('Progresso salvo neste navegador.');
		return true;
	} catch (error) {
		if (saveStatus) saveStatus.textContent = 'FALHA AO SALVAR';
		console.error('Não foi possível salvar o progresso local.', error);
		if (showFeedback) showMessage('Não foi possível salvar. Verifique o armazenamento do navegador.');
		return false;
	}
}

function mergeSavedObject(defaults, saved) {
	if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
	const merged = {};
	for (const key of Object.keys(defaults)) {
		const defaultValue = defaults[key];
		const value = saved[key];
		if (defaultValue && typeof defaultValue === 'object') {
			merged[key] = mergeSavedObject(defaultValue, value);
			if (!merged[key]) return null;
		} else if (typeof defaultValue === 'number') {
			if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1000000) return null;
			merged[key] = value;
		} else if (typeof value === typeof defaultValue) {
			merged[key] = value;
		} else {
			return null;
		}
	}
	return merged;
}

function isValidSavedEntities(snapshot) {
	return Array.isArray(snapshot.mapObstacles) &&
		snapshot.mapObstacles.every(obstacle => obstacle &&
			['rock', 'crate', 'pillar', 'bamboo', 'shrine'].includes(obstacle.type) &&
			[obstacle.x, obstacle.y, obstacle.w, obstacle.h].every(Number.isFinite)) &&
		(snapshot.mapDecorations === undefined ||
			(Array.isArray(snapshot.mapDecorations) && snapshot.mapDecorations.every(detail => detail &&
				['moss', 'rubble', 'crack'].includes(detail.type) &&
				[detail.x, detail.y, detail.scale, detail.rotation].every(Number.isFinite)))) &&
		Array.isArray(snapshot.dummies) &&
		snapshot.dummies.every(dummy => dummy &&
			[dummy.x, dummy.y, dummy.hp, dummy.maxHp, dummy.hitUntil, dummy.respawnAt].every(Number.isFinite) &&
			typeof dummy.rewardClaimed === 'boolean') &&
		Array.isArray(snapshot.pickups) &&
		snapshot.pickups.every(pickup => pickup &&
			['potion', 'coin', 'chest', 'scroll', 'starRelic', 'cloneScroll'].includes(pickup.type) &&
			[pickup.x, pickup.y, pickup.phase].every(Number.isFinite) &&
			typeof pickup.hidden === 'boolean');
}

function loadProgress(showFeedback) {
	const saveStatus = document.getElementById('save-status');
	let snapshot;
	try {
		const stored = localStorage.getItem(saveKey);
		if (!stored) {
			if (saveStatus) saveStatus.textContent = 'SEM SAVE';
			if (showFeedback) showMessage('Ainda não há progresso salvo neste navegador.');
			return false;
		}
		snapshot = JSON.parse(stored);
	} catch (error) {
		if (saveStatus) saveStatus.textContent = 'SAVE INVÁLIDO';
		console.error('Não foi possível ler o progresso local.', error);
		if (showFeedback) showMessage('O save não pôde ser lido. Ele foi mantido sem alterações.');
		return false;
	}

	const savedPlayer = snapshot && snapshot.version === saveVersion
		? mergeSavedObject(player, snapshot.player)
		: null;
	if (!savedPlayer || !isValidSavedEntities(snapshot) ||
		!Number.isInteger(snapshot.campaignPhase) || snapshot.campaignPhase < 1 ||
		snapshot.campaignPhase > campaignLength || !Number.isInteger(snapshot.phaseKills) ||
		snapshot.phaseKills < 0 || snapshot.phaseKills > enemiesRequiredForPhase(snapshot.campaignPhase) ||
		typeof snapshot.campaignComplete !== 'boolean' || typeof snapshot.runRecorded !== 'boolean' ||
		!Number.isFinite(snapshot.lastRunScore)) {
		if (saveStatus) saveStatus.textContent = 'SAVE INVÁLIDO';
		if (showFeedback) showMessage('O save é incompatível ou inválido; a partida atual foi mantida.');
		return false;
	}

	const numericProgress = [
		...Object.values(savedPlayer.gear),
		...Object.values(savedPlayer.upgrades),
		...Object.values(savedPlayer.passives)
	];
	if (!['up', 'down', 'left', 'right'].includes(savedPlayer.direction) ||
		savedPlayer.maxHp < 1 || savedPlayer.hp < 0 || savedPlayer.hp > savedPlayer.maxHp ||
		savedPlayer.level < 1 || savedPlayer.coins < 0 || savedPlayer.skillPoints < 0 ||
		numericProgress.some(value => !Number.isInteger(value) || value < 0)) {
		if (saveStatus) saveStatus.textContent = 'SAVE INVÁLIDO';
		if (showFeedback) showMessage('O save contém valores inválidos; a partida atual foi mantida.');
		return false;
	}

	Object.assign(player, savedPlayer);
	player.x = constrain(player.x, arena.left + 18, arena.right - 18);
	player.y = constrain(player.y, arena.top + 18, arena.bottom - 18);
	campaignPhase = snapshot.campaignPhase;
	phaseKills = snapshot.phaseKills;
	campaignComplete = snapshot.campaignComplete;
	runRecorded = snapshot.runRecorded;
	lastRunScore = snapshot.lastRunScore;
	mapObstacles.splice(0, mapObstacles.length, ...snapshot.mapObstacles);
	const mapNeedsExpansion = mapObstacles.length < mapObstacleTargetCount();
	if (mapNeedsExpansion) {
		generateMapObstacles();
		mapDecorations.length = 0;
	}
	if (!mapNeedsExpansion && snapshot.mapDecorations) {
		mapDecorations.splice(0, mapDecorations.length, ...snapshot.mapDecorations);
	} else {
		mapDecorations.length = 0;
		generateMapDecorations();
	}
	dummies.splice(0, dummies.length, ...snapshot.dummies);
	pickups.splice(0, pickups.length, ...snapshot.pickups);
	if (isMapBlocked(player.x, player.y, 18)) {
		const safeSpot = findOpenMapSpot(0);
		player.x = safeSpot.x;
		player.y = safeSpot.y;
	}
	enemies.length = 0;
	projectiles.length = 0;
	effects.length = 0;
	clones.length = 0;
	shadowCompanions.length = player.passives.shadowClone;
	for (let i = 0; i < shadowCompanions.length; i++) {
		shadowCompanions[i] = { phase: random(TWO_PI), attackAt: 0 };
	}
	currentTheme = mapThemes[(campaignPhase - 1) % mapThemes.length];
	phaseTransitionAt = 0;
	shopOpen = false;
	rankingOpen = false;
	teleportAiming = false;
	lastEnemySpawn = millis() - Math.max(1050, 4200 - campaignPhase * 55);
	phaseUIState = '';

	if (phaseKills >= enemiesRequiredForPhase(campaignPhase)) {
		if (campaignPhase === campaignLength) {
			campaignComplete = true;
			recordRunScore();
		} else {
			campaignPhase += 1;
			phaseKills = 0;
			generatePhaseContent();
			lastEnemySpawn = millis() - Math.max(1050, 4200 - campaignPhase * 55);
		}
	}

	if (saveStatus) saveStatus.textContent = 'SAVE CARREGADO';
	if (showFeedback) showMessage('Progresso carregado.');
	return true;
}

function recordRunScore() {
	if (runRecorded) return;
	runRecorded = true;
	lastRunScore = player.score;
	const entries = readLeaderboard();
	entries.push({ score: lastRunScore, date: new Date().toLocaleDateString('pt-BR') });
	entries.sort((a, b) => b.score - a.score);
	leaderboardEntries = entries.slice(0, 10);
	try {
		localStorage.setItem('ninjaArcadeLeaderboard', JSON.stringify(leaderboardEntries));
		rankingError = '';
	} catch (error) {
		rankingError = 'Não foi possível salvar a classificação neste navegador.';
		console.error(rankingError, error);
	}
}

function toggleRanking() {
	rankingOpen = !rankingOpen;
	if (rankingOpen) {
		shopOpen = false;
		leaderboardEntries = readLeaderboard();
	}
	document.querySelectorAll('[data-ranking], [data-action="ranking"]').forEach(button => {
		button.setAttribute('aria-expanded', String(rankingOpen));
	});
	gameCanvas.focus({ preventScroll: true });
}

function drawRanking() {
	const compact = compactHud;
	push();
	noStroke();
	fill(4, 10, 17, 220);
	rect(0, 0, width, height);
	fill('#14232e');
	stroke('#31d6c6');
	strokeWeight(1);
	rect(compact ? 24 : 125, compact ? 12 : 45, compact ? 752 : 550, compact ? 426 : 360, 14);
	noStroke();
	textAlign(CENTER, CENTER);
	textStyle(BOLD);
	fill('#31d6c6');
	textSize(compact ? 30 : 21);
	text('MELHORES PONTUAÇÕES', width / 2, compact ? 43 : 78);
	textStyle(NORMAL);
	fill('#b6c8c3');
	textSize(compact ? 18 : 11);
	text('CLASSIFICAÇÃO LOCAL · MELHOR RUN', width / 2, compact ? 70 : 102);
	if (lastRunScore > 0) {
		fill('#f0c77c');
		textSize(compact ? 18 : 12);
		text(`ÚLTIMA RUN: ${lastRunScore.toLocaleString('pt-BR')} PTS`, width / 2, compact ? 91 : 122);
	}
	if (rankingError) {
		fill('#ffb36b');
		text(rankingError, width / 2, compact ? 92 : 133);
	} else if (!leaderboardEntries.length) {
		fill('#d3e2dd');
		text('Ainda sem registros. Sobreviva e acumule pontos!', width / 2, compact ? 130 : 180);
	}
	textAlign(LEFT, CENTER);
	for (let i = 0; i < leaderboardEntries.length; i++) {
		const entry = leaderboardEntries[i];
		const y = (compact ? 110 : 137) + i * (compact ? 29 : 22);
		fill(i === 0 ? '#f0c77c' : '#d3e2dd');
		textStyle(BOLD);
		textSize(compact ? 19 : 12);
		text(`${String(i + 1).padStart(2, '0')}.`, compact ? 72 : 165, y);
		textStyle(NORMAL);
		textSize(compact ? 18 : 12);
		text(`${entry.score.toLocaleString('pt-BR')} PTS`, compact ? 145 : 215, y);
		textAlign(RIGHT, CENTER);
		fill('#9eb2ad');
		textSize(compact ? 16 : 10);
		text(entry.date, compact ? 725 : 635, y);
		textAlign(LEFT, CENTER);
	}
	textAlign(CENTER, CENTER);
	fill('#9eb2ad');
	textSize(compact ? 17 : 11);
	text('R ou ESC para fechar · Pontuação salva neste navegador', width / 2, compact ? 417 : 380);
	pop();
}

function restartCampaign() {
	campaignPhase = 1;
	phaseKills = 0;
	phaseTransitionAt = 0;
	campaignComplete = false;
	phaseUIState = '';
	player.x = world.width / 2;
	player.y = world.height / 2 + 20;
	player.direction = 'up';
	player.facingAngle = -Math.PI / 2;
	player.velocityX = 0;
	player.velocityY = 0;
	player.hp = 100;
	player.maxHp = 100;
	player.invulnerableUntil = 0;
	player.level = 1;
	player.xp = 0;
	player.skillPoints = 0;
	player.coins = 0;
	player.score = 0;
	player.damage = 1;
	player.speed = 3.2;
	player.shurikenSpeed = 8;
	player.shurikenCooldown = 350;
	player.doubleShuriken = false;
	player.upgrades = { shurikenSpeed: 0, rapidFire: 0, doubleShuriken: 0 };
	player.unlocked = { smoke: false, clone: false, flyingKick: false, flameArc: false, secretPulse: false, chakraBurst: false };
	player.gear = { blade: 0, armor: 0, boots: 0, focus: 0, heart: 0, kunai: 0, gauntlets: 0 };
	player.relics = { phantomEdge: false, heartSigil: false, magnet: false };
	player.passives = { ironSkin: 0, lifeSteal: 0, melee: 0, scavenger: 0, regeneration: 0, critical: 0, quickstep: 0, chakraFlow: 0, vengeance: 0, orbitingStars: 0, shadowClone: 0 };
	player.shurikenDamage = 1;
	player.pickupRadius = 28;
	clearMovementInput();
	nextRegenerationAt = 0;
	shopCategory = 'powers';
	shopPage = 0;
	cooldowns = { shuriken: 0, smoke: 0, clone: 0, punch: 0, kick: 0, flyingKick: 0, flameArc: 0, secretPulse: 0, chakraBurst: 0 };
	shopOpen = false;
	rankingOpen = false;
	document.querySelectorAll('[data-ranking], [data-action="ranking"]').forEach(button => {
		button.setAttribute('aria-expanded', 'false');
	});
	teleportAiming = false;
	teleportTarget = { x: world.width / 2, y: world.height / 2 };
	enemies.length = 0;
	projectiles.length = 0;
	effects.length = 0;
	clones.length = 0;
	shadowCompanions.length = 0;
	lastEnemySpawn = -4200;
	runRecorded = false;
	generatePhaseContent();
	saveProgress(false);
}

function isControlDown(keyCode, letterCode) {
	return (isGameActive() && (keyIsDown(keyCode) || keyIsDown(letterCode))) || virtualKeys.has(letterCode);
}

function directionFromVector(x, y) {
	if (Math.abs(x) > Math.abs(y)) return x < 0 ? 'left' : 'right';
	return y < 0 ? 'up' : 'down';
}

function isGameActive() {
	return document.activeElement === gameCanvas;
}

function toggleFullscreen() {
	const frame = document.querySelector('.game-frame');
	if (document.fullscreenElement) {
		document.exitFullscreen().catch(() => showMessage('Não foi possível sair da tela cheia.'));
	} else if (frame.requestFullscreen) {
		frame.requestFullscreen().catch(() => showMessage('Tela cheia não disponível neste navegador.'));
	} else {
		showMessage('Tela cheia não disponível neste navegador.');
	}
}

function xpForNextLevel() {
	return 20 + (player.level - 1) * 10;
}

function gainXp(amount) {
	player.xp += amount;
	while (player.xp >= xpForNextLevel()) {
		player.xp -= xpForNextLevel();
		player.level += 1;
		player.skillPoints += 1;
		player.maxHp += 5;
		player.hp = Math.min(player.maxHp, player.hp + 10);
		if (player.level % 5 === 0) {
			player.maxHp += 10;
			player.hp = Math.min(player.maxHp, player.hp + 10);
			player.damage += 1;
			showMessage(`Nível ${player.level}! +1 dano, vida extra e ponto de habilidade.`);
		} else {
			showMessage(`Nível ${player.level}! +1 ponto de habilidade e vida recuperada.`);
		}
	}
}


// ============================================
// SHURIKEN
// ============================================

function throwShuriken(targetX, targetY) {
	const now = millis();
	if (now < cooldowns.shuriken) return showMessage('Shuriken recarregando!');

	const dx = targetX - player.x;
	const dy = targetY - player.y;
	const distance = Math.hypot(dx, dy);
	if (distance < 1) return;

	const shotCount = player.doubleShuriken ? 2 : 1;
	for (let shot = 0; shot < shotCount; shot++) {
		const spread = shotCount === 1 ? 0 : (shot === 0 ? -0.09 : 0.09);
		const angle = Math.atan2(dy, dx) + spread;
		projectiles.push({
			x: player.x,
			y: player.y,
			vx: Math.cos(angle) * player.shurikenSpeed,
			vy: Math.sin(angle) * player.shurikenSpeed,
			angle: 0,
			damage: player.shurikenDamage,
			expires: now + 1300
		});
	}
	cooldowns.shuriken = now + player.shurikenCooldown;
	effects.push({ type: 'spark', x: player.x, y: player.y, starts: now, duration: 180 });
}

function throwShurikenForward() {
	const facing = { x: Math.cos(player.facingAngle), y: Math.sin(player.facingAngle) };
	throwShuriken(player.x + facing.x * 100, player.y + facing.y * 100);
}

function updateProjectiles(now) {
	for (let i = projectiles.length - 1; i >= 0; i--) {
		const shuriken = projectiles[i];
		shuriken.x += shuriken.vx * frameScale;
		shuriken.y += shuriken.vy * frameScale;
		shuriken.angle += 0.3 * frameScale;

		const target = dummies.find(dummy => !dummy.respawnAt &&
			Math.hypot(dummy.x - shuriken.x, dummy.y - shuriken.y) < 18);
		const enemy = enemies.find(mob => Math.hypot(mob.x - shuriken.x, mob.y - shuriken.y) < 19);

		if (isMapBlocked(shuriken.x, shuriken.y, 3)) {
			effects.push({ type: 'spark', x: shuriken.x, y: shuriken.y, starts: now, duration: 180 });
			projectiles.splice(i, 1);
		} else if (target) {
			damageDummy(target, now, shuriken.damage);
			projectiles.splice(i, 1);
		} else if (enemy) {
			damageEnemy(enemy, now, shuriken.damage);
			projectiles.splice(i, 1);
		} else if (now > shuriken.expires || shuriken.x < arena.left || shuriken.x > arena.right ||
			shuriken.y < arena.top || shuriken.y > arena.bottom) {
			effects.push({ type: 'spark', x: shuriken.x, y: shuriken.y, starts: now, duration: 220 });
			projectiles.splice(i, 1);
		}
	}
}

function drawProjectiles() {
	for (const shuriken of projectiles) {
		push();
		translate(shuriken.x, shuriken.y);
		rotate(shuriken.angle);
		noStroke();
		fill('#dce7e5');
		beginShape();
		for (let i = 0; i < 8; i++) {
			const radius = i % 2 === 0 ? 11 : 3;
			vertex(Math.cos(i * QUARTER_PI) * radius, Math.sin(i * QUARTER_PI) * radius);
		}
		endShape(CLOSE);
		fill('#60747a');
		circle(0, 0, 3);
		pop();
	}
}


// ============================================
// FUMAÇA E TELETRANSPORTE
// ============================================

function beginTeleport() {
	const now = millis();
	if (!player.unlocked.smoke) return showMessage('Habilidade bloqueada: abra a loja com B.');
	if (now < cooldowns.smoke) return showMessage('Bomba de fumaça recarregando!');

	teleportAiming = true;
	const facing = { x: Math.cos(player.facingAngle), y: Math.sin(player.facingAngle) };
	teleportTarget = {
		x: constrain(player.x + facing.x * 100, arena.left + 18, arena.right - 18),
		y: constrain(player.y + facing.y * 100, arena.top + 18, arena.bottom - 18)
	};
	showMessage('Mova a mira com WASD/setas e confirme com Enter, ou toque na arena.');
}

function teleportTo(targetX, targetY) {
	const now = millis();
	if (targetX < arena.left + 18 || targetX > arena.right - 18 ||
		targetY < arena.top + 18 || targetY > arena.bottom - 18 || isMapBlocked(targetX, targetY, 18)) {
		return showMessage('Escolha um ponto dentro da arena.');
	}

	effects.push({ type: 'smoke', x: player.x, y: player.y, starts: now, duration: 650 });
	player.x = targetX;
	player.y = targetY;
	player.invulnerableUntil = now + 450;
	effects.push({ type: 'smoke', x: player.x, y: player.y, starts: now, duration: 650 });
	cooldowns.smoke = now + 4500 * cooldownMultiplier();
	teleportAiming = false;
	showMessage('Fuuush! Teletransporte!');
}

function drawTeleportTarget() {
	push();
	noFill();
	stroke('#9af0c1');
	strokeWeight(2);
	circle(teleportTarget.x, teleportTarget.y, 34 + Math.sin(millis() / 100) * 4);
	line(teleportTarget.x - 23, teleportTarget.y, teleportTarget.x + 23, teleportTarget.y);
	line(teleportTarget.x, teleportTarget.y - 23, teleportTarget.x, teleportTarget.y + 23);
	pop();
}


// ============================================
// CLONE E SUBSTITUIÇÃO
// ============================================

function cloneSubstitution() {
	const now = millis();
	if (!player.unlocked.clone) return showMessage('Habilidade bloqueada: abra a loja com B.');
	if (now < cooldowns.clone) return showMessage('Substituição recarregando!');

	const facing = directionVectors[player.direction];
	clones.push({ x: player.x, y: player.y, direction: player.direction, expires: now + 1600 });
	effects.push({ type: 'smoke', x: player.x, y: player.y, starts: now, duration: 500 });

	moveOnMap(player, -facing.x * 72, -facing.y * 72, 15);
	player.invulnerableUntil = now + 550;
	effects.push({ type: 'smoke', x: player.x, y: player.y, starts: now, duration: 500 });

	cooldowns.clone = now + 3000 * cooldownMultiplier();
	showMessage('Kage Bunshin! Substituição!');
}

function drawClones(now) {
	for (let i = clones.length - 1; i >= 0; i--) {
		const clone = clones[i];
		const remaining = (clone.expires - now) / 1600;
		if (remaining <= 0) {
			clones.splice(i, 1);
			continue;
		}

		push();
		drawingContext.globalAlpha = constrain(remaining, 0, 0.6);
		drawNinjaAt(clone.x, clone.y, clone.direction, true);
		pop();
	}
}

function drawNinjaAt(x, y, direction, isClone) {
	const facing = directionVectors[direction];
	push();
	translate(x, y);
	noStroke();
	fill(isClone ? '#9bc4bc' : '#111c2c');
	ellipse(0, 5, 28, 29);
	fill(isClone ? '#d9e8e2' : '#263d50');
	rectMode(CENTER);
	rect(0, 5, 18, 19, 5);
	fill(isClone ? '#eafff7' : '#31d6c6');
	rect(-7, 7, 14, 3, 1);
	fill(isClone ? '#b7d9d0' : '#172638');
	ellipse(0, -8, 28, 25);
	fill(isClone ? '#f0f7f4' : '#31d6c6');
	rect(0, -10, 18, 6, 3);
	rectMode(CORNER);
	pop();
	drawFacingMarker(x, y, Math.atan2(facing.y, facing.x), isClone ? '#eafff7' : '#f0a85e');
}

function drawFacingMarker(x, y, angle, color, size = 1) {
	push();
	translate(x, y);
	rotate(angle + HALF_PI);
	noStroke();
	fill(color);
	triangle(0, -28 * size, -5 * size, -19 * size, 5 * size, -19 * size);
	pop();
}


// ============================================
// GOLPES E EFEITOS VISUAIS
// ============================================

function attack(type, cooldown, duration, distance, aimAngle) {
	const now = millis();
	if (type === 'flyingKick' && !player.unlocked.flyingKick) {
		return showMessage('Voadeira bloqueada: abra a loja com B.');
	}
	if (type === 'flameArc' && !player.unlocked.flameArc) {
		return showMessage('Arco de fogo bloqueado: abra a loja com B.');
	}
	if (now < cooldowns[type]) return showMessage('Esse golpe ainda está recarregando!');

	const angle = aimAngle === undefined ? Math.atan2(directionVectors[player.direction].y,
		directionVectors[player.direction].x) : aimAngle;
	const facing = { x: Math.cos(angle), y: Math.sin(angle) };
	effects.push({
		type,
		x: player.x + facing.x * distance,
		y: player.y + facing.y * distance,
		direction: player.direction,
		angle,
		starts: now,
		duration
	});

	const ranges = { punch: 55, kick: 80, flyingKick: 110 };
	const range = ranges[type];
	const candidates = [
		...dummies.filter(dummy => !dummy.respawnAt),
		...enemies
	].map(target => {
		const dx = target.x - player.x;
		const dy = target.y - player.y;
		const forward = dx * facing.x + dy * facing.y;
		const side = Math.abs(dx * facing.y - dy * facing.x);
		const radialDistance = Math.hypot(dx, dy);
		const inArc = type === 'flameArc' && forward > 0 && radialDistance < 118 &&
			Math.atan2(Math.abs(dx * facing.y - dy * facing.x), Math.max(0, forward)) < 0.9;
		return { target, forward, side, inArc };
	}).filter(hit => type === 'flameArc'
		? hit.inArc
		: hit.forward > 0 && hit.forward < range && hit.side < 25)
		.sort((a, b) => a.forward - b.forward);

	const targetsHit = type === 'punch' ? candidates.slice(0, 1) :
		candidates.slice(0, type === 'kick' ? 3 : type === 'flyingKick' ? 4 : 6);
	const damageMultiplier = type === 'punch' ? 1 : type === 'kick' ? 1.75 :
		type === 'flyingKick' ? 2.4 : 1.5;
	const gauntletMultiplier = 1 + player.gear.gauntlets * 0.18;
	for (const hit of targetsHit) {
		const { target } = hit;
		if (dummies.includes(target)) {
			damageDummy(target, now, player.damage * damageMultiplier * gauntletMultiplier *
				(1 + player.passives.melee * 0.25));
			continue;
		}
		const knockback = type === 'punch' ? 13 : type === 'kick' ? 28 : type === 'flameArc' ? 8 : 40;
		const stun = type === 'punch' ? 300 : type === 'kick' ? 620 : type === 'flameArc' ? 180 : 900;
		moveOnMap(target, facing.x * knockback, facing.y * knockback, target.isBoss ? 23 : 18);
		damageEnemy(target, now, player.damage * damageMultiplier * gauntletMultiplier *
			(1 + player.passives.melee * 0.25), target.isBoss ? 220 : stun);
	}

	if (type === 'flyingKick') {
		moveOnMap(player, facing.x * 26, facing.y * 26, 15);
	}
	cooldowns[type] = now + cooldown * cooldownMultiplier();
}

function mobileAttack() {
	if (shopOpen || rankingOpen || campaignComplete || phaseTransitionAt) return;

	const targets = [
		...enemies,
		...dummies.filter(dummy => !dummy.respawnAt)
	].map(target => ({ target, distance: Math.hypot(target.x - player.x, target.y - player.y) }))
		.sort((a, b) => a.distance - b.distance);
	const nearest = targets[0];
	if (!nearest) {
		if (millis() >= cooldowns.shuriken) throwShurikenForward();
		return;
	}

	const dx = nearest.target.x - player.x;
	const dy = nearest.target.y - player.y;
	const angle = Math.atan2(dy, dx);
	player.facingAngle = angle;
	player.direction = directionFromVector(Math.cos(angle), Math.sin(angle));

	const nearbyTargets = targets.filter(entry => entry.distance <= 118).length;
	if (player.unlocked.flameArc && nearbyTargets > 1 && millis() >= cooldowns.flameArc) {
		attack('flameArc', 2200, 500, 60, angle);
		return;
	}
	if (nearest.distance > 80 && nearest.distance <= 110 &&
		player.unlocked.flyingKick && millis() >= cooldowns.flyingKick) {
		attack('flyingKick', 900, 420, 42, angle);
		return;
	}

	if (nearest.distance <= 80) {
		const closeTargets = targets.filter(entry => entry.distance <= 100).length;
		if (nearest.distance > 52 || closeTargets > 1) {
			if (millis() < cooldowns.kick) return;
			attack('kick', 500, 300, 32, angle);
		} else {
			if (millis() < cooldowns.punch) return;
			attack('punch', 280, 190, 26, angle);
		}
		return;
	}

	if (millis() >= cooldowns.shuriken) throwShuriken(nearest.target.x, nearest.target.y);
}

function secretPulse() {
	const now = millis();
	if (!player.unlocked.secretPulse) return showMessage('Segredo ainda não descoberto. Explore as fases múltiplas de 5.');
	if (now < cooldowns.secretPulse) return showMessage('Pulso das Sombras recarregando!');
	const targets = [...enemies].filter(enemy => Math.hypot(enemy.x - player.x, enemy.y - player.y) < 112);
	for (const enemy of targets) damageEnemy(enemy, now, player.damage * 1.8, enemy.isBoss ? 220 : 420);
	effects.push({ type: 'pulse', x: player.x, y: player.y, starts: now, duration: 420 });
	cooldowns.secretPulse = now + 6500 * cooldownMultiplier();
	showMessage(`Pulso das Sombras! ${targets.length} alvo(s) atingido(s).`);
}

function chakraBurst() {
	const now = millis();
	if (!player.unlocked.chakraBurst) return showMessage('Explosão de chakra bloqueada: abra a loja com B.');
	if (now < cooldowns.chakraBurst) return showMessage('Explosão de chakra recarregando!');
	const targets = enemies.filter(enemy => Math.hypot(enemy.x - player.x, enemy.y - player.y) < 138);
	for (const enemy of targets) {
		damageEnemy(enemy, now, player.damage * 1.35, enemy.isBoss ? 260 : 680);
	}
	effects.push({ type: 'chakra', x: player.x, y: player.y, starts: now, duration: 480 });
	cooldowns.chakraBurst = now + 5200 * cooldownMultiplier();
	showMessage(`Explosão de chakra! ${targets.length} inimigo(s) atingido(s).`);
}

function drawEffects(now) {
	for (let i = effects.length - 1; i >= 0; i--) {
		const effect = effects[i];
		const progress = (now - effect.starts) / effect.duration;
		if (progress >= 1) {
			effects.splice(i, 1);
			continue;
		}

		const fade = 1 - progress;
		push();
		translate(effect.x, effect.y);
		drawingContext.globalAlpha = fade;
		noFill();

		if (effect.type === 'smoke') {
			noStroke();
			fill('#b7c8c0');
			for (let puff = 0; puff < 7; puff++) {
				const angle = puff * TWO_PI / 7;
				const spread = 8 + progress * 24;
				circle(Math.cos(angle) * spread, Math.sin(angle) * spread, 15 + progress * 14);
			}
		} else if (effect.type === 'spark') {
			stroke('#ffe48a');
			strokeWeight(2);
			for (let ray = 0; ray < 4; ray++) {
				const angle = ray * HALF_PI + progress;
				line(Math.cos(angle) * 3, Math.sin(angle) * 3,
					Math.cos(angle) * 12 * fade, Math.sin(angle) * 12 * fade);
			}
		} else if (effect.type === 'telegraph') {
			noFill();
			stroke('#ffbd70');
			strokeWeight(2);
			circle(0, 0, 44 + progress * 18);
			rotate(effect.angle);
			line(18, 0, 112, 0);
		} else if (effect.type === 'pulse') {
			noFill();
			stroke('#c5a5ff');
			strokeWeight(5 * fade);
			circle(0, 0, 20 + progress * 220);
		} else if (effect.type === 'chakra') {
			stroke('#69e6d3');
			strokeWeight(7 * fade);
			circle(0, 0, 24 + progress * 276);
			stroke('#d0fff2');
			strokeWeight(2);
			circle(0, 0, 24 + progress * 220);
		} else if (effect.type === 'critical') {
			noStroke();
			fill('#ffe38c');
			textAlign(CENTER, CENTER);
			textStyle(BOLD);
			textSize(12 + progress * 4);
			text('CRÍTICO!', 0, -progress * 16);
		} else {
			drawAttackEffect(effect, progress);
		}

		pop();
	}
}

function drawAttackEffect(effect, progress) {
	const angle = effect.angle ?? Math.atan2(
		directionVectors[effect.direction].y,
		directionVectors[effect.direction].x
	);
	const reach = effect.type === 'flyingKick' ? 42 : effect.type === 'kick' ? 32 : 25;

	push();
	rotate(angle);
	if (effect.type === 'flameArc') {
		noFill();
		stroke('#ff9d67');
		strokeWeight(10);
		strokeCap(ROUND);
		arc(35, 0, 100, 100, -0.9 + progress * 0.12, 0.9 - progress * 0.12);
		pop();
		return;
	}
	stroke(effect.type === 'punch' ? '#fff1c1' : '#e67b70');
	strokeWeight(effect.type === 'flyingKick' ? 8 : 5);
	strokeCap(ROUND);
	line(-8, 0, reach * (0.45 + progress * 0.65), 0);

	noStroke();
	fill(255, 232, 173, 180);
	circle(reach * (0.45 + progress * 0.65), 0, effect.type === 'flyingKick' ? 18 : 12);
	if (effect.type === 'flyingKick') {
		noFill();
		stroke('#f8c46a');
		strokeWeight(3);
		arc(0, 0, 72, 72, -0.8, 0.8);
	}
	pop();
}


// ============================================
// HUD, RECARGAS E TECLAS
// ============================================

function drawHud(now) {
	noStroke();
	fill(12, 21, 28, 235);
	rect(14, 10, width - 28, compactHud ? 110 : 76, 10);

	if (compactHud) {
		textAlign(LEFT, CENTER);
		textStyle(BOLD);
		textSize(22);
		fill('#f0a85e');
		text(`LV ${player.level}`, 25, 32);

		textStyle(NORMAL);
		textSize(19);
		fill('#c0d0d2');
		text('HP', 105, 32);
		drawHealthMeter(135, 25, 190, 12, player.hp, player.maxHp);
		text(`${Math.ceil(player.hp)}/${player.maxHp}`, 335, 32);
		fill('#f0c77c');
		text(`◉ ${player.coins}`, 470, 32);
		fill('#c7b1ff');
		text(`✦ ${player.skillPoints}`, 565, 32);
		fill('#f0c77c');
		text(`PTS ${player.score.toLocaleString('pt-BR')}`, 635, 82);
		fill('#31d6c6');
		textStyle(BOLD);
		text('B  LOJA', 690, 32);

		textStyle(NORMAL);
		textSize(19);
		fill('#c0d0d2');
		text('XP', 25, 82);
		drawMeter(62, 76, 270, 12, player.xp / xpForNextLevel(), '#31d6c6');
		text(`${player.xp}/${xpForNextLevel()}`, 342, 82);
		return;
	}

	textAlign(LEFT, CENTER);
	textStyle(BOLD);
	textSize(13);
	fill('#f0a85e');
	text(`LV ${player.level}`, 25, 28);

	textStyle(NORMAL);
	textSize(10);
	fill('#c0d0d2');
	text('HP', 76, 27);
	drawHealthMeter(96, 22, 118, 9, player.hp, player.maxHp);
	text(`${Math.ceil(player.hp)}/${player.maxHp}`, 219, 27);

	fill('#c0d0d2');
	text('XP', 264, 27);
	drawMeter(285, 22, 105, 9, player.xp / xpForNextLevel(), '#31d6c6');
	text(`${player.xp}/${xpForNextLevel()}`, 395, 27);

	fill('#f0c77c');
	text(`◉ ${player.coins}`, 457, 27);
	fill('#c7b1ff');
	text(`✦ ${player.skillPoints}`, 526, 27);
	fill('#f0c77c');
	text(`PTS ${player.score.toLocaleString('pt-BR')}`, 586, 27);

	fill('#31d6c6');
	textStyle(BOLD);
	text('B  LOJA', 684, 27);

	textStyle(NORMAL);
	textSize(10);
	const withCooldown = (label, id) => {
		const remaining = Math.max(0, cooldowns[id] - now);
		return remaining > 0 ? `${label} ${ (remaining / 1000).toFixed(1) }s` : label;
	};
	const controls = [
		[withCooldown('ESPAÇO · SHURIKEN', 'shuriken'), true],
		[withCooldown('E · FUMAÇA', 'smoke'), player.unlocked.smoke],
		[withCooldown('Q · CLONE', 'clone'), player.unlocked.clone],
		['J · SOCO', true],
		['K · CHUTE', true],
		[withCooldown('L · VOADEIRA', 'flyingKick'), player.unlocked.flyingKick],
		[withCooldown('T · CHAKRA', 'chakraBurst'), player.unlocked.chakraBurst]
	];
	let x = 25;
	for (const [label, unlocked] of controls) {
		fill(unlocked ? '#d5e5e0' : '#66787b');
		text(label, x, 68);
		x += label.length * 5.7 + 15;
	}
}

function drawMeter(x, y, meterWidth, meterHeight, fraction, color) {
	noStroke();
	fill('#26363b');
	rect(x, y, meterWidth, meterHeight, meterHeight / 2);
	fill(color);
	rect(x, y, meterWidth * constrain(fraction, 0, 1), meterHeight, meterHeight / 2);
}

const shopItems = [
	{ id: 'smoke', type: 'skill', name: 'Fumaça tática', description: 'Escolha um ponto e teleporte.', points: 1, level: 2 },
	{ id: 'clone', type: 'skill', name: 'Clone holográfico', description: 'Crie um clone e faça a substituição.', points: 2, level: 3 },
	{ id: 'flyingKick', type: 'skill', name: 'Voadeira vetorial', description: 'Avance e atinja inimigos à frente.', points: 2, level: 4 },
	{ id: 'flameArc', type: 'skill', name: 'Arco de fogo', description: 'Golpe em leque contra vários alvos.', points: 2, level: 5 },
	{ id: 'chakraBurst', type: 'skill', name: 'Explosão de chakra', description: 'Atordoe inimigos próximos.', points: 2, level: 4 },
	{ id: 'shurikenSpeed', type: 'upgrade', name: 'Shuriken veloz', description: 'Projéteis mais rápidos por nível.', max: 3 },
	{ id: 'rapidFire', type: 'upgrade', name: 'Rajada ninja', description: 'Lance shurikens mais depressa.', max: 3 },
	{ id: 'doubleShuriken', type: 'upgrade', name: 'Shuriken duplo', description: 'Lance dois de uma vez.', max: 1 },
	{ id: 'blade', type: 'gear', name: 'Lâmina de plasma', description: '+1 de dano por melhoria.', max: 3 },
	{ id: 'armor', type: 'gear', name: 'Armadura modular', description: '+25 de vida máxima.', max: 3 },
	{ id: 'boots', type: 'gear', name: 'Botas vetoriais', description: '+velocidade de movimento.', max: 3 },
	{ id: 'focus', type: 'gear', name: 'Amuleto de foco', description: 'Reduz recarga das habilidades.', max: 3 },
	{ id: 'heart', type: 'gear', name: 'Amuleto de vida', description: '+100 de vida máxima (um coração).', max: 1 },
	{ id: 'kunai', type: 'gear', name: 'Kunai temperada', description: '+1 de dano por shuriken.', max: 3 },
	{ id: 'gauntlets', type: 'gear', name: 'Manoplas de impacto', description: '+18% de dano nos golpes por nível.', max: 3 },
	{ id: 'ironSkin', type: 'passive', name: 'Pele de ferro', description: 'Reduz o dano recebido em 10% por nível.', max: 3 },
	{ id: 'lifeSteal', type: 'passive', name: 'Colheita vital', description: 'Recupere vida ao derrotar inimigos.', max: 3 },
	{ id: 'melee', type: 'passive', name: 'Punhos de aço', description: '+25% de dano nos golpes físicos por nível.', max: 3 },
	{ id: 'scavenger', type: 'passive', name: 'Catador', description: 'Mais moedas, cura e alcance de coleta.', max: 3 },
	{ id: 'regeneration', type: 'passive', name: 'Fluxo vital', description: 'Recupere vida automaticamente.', max: 3 },
	{ id: 'critical', type: 'passive', name: 'Ponto preciso', description: 'Chance de causar dano crítico.', max: 3 },
	{ id: 'quickstep', type: 'passive', name: 'Passo do vento', description: '+6% de velocidade por nível.', max: 3 },
	{ id: 'chakraFlow', type: 'passive', name: 'Fluxo de chakra', description: 'Reduz recargas de habilidades.', max: 3 },
	{ id: 'vengeance', type: 'passive', name: 'Último fôlego', description: 'Cause mais dano com pouca vida.', max: 3 }
];

function drawShop() {
	const compact = compactHud;
	const columns = compact ? 2 : 4;
	const cardWidth = compact ? 350 : 160;
	const cardHeight = compact ? 68 : 78;
	const cardStepY = compact ? 72 : 88;
	const cardStartX = compact ? 38 : 52;
	const cardStartY = compact ? 99 : 105;
	const cardStepX = compact ? 370 : 174;
	const pageSize = compact ? 6 : 8;
	push();
	noStroke();
	fill(4, 10, 17, 205);
	rect(0, 0, width, height);

	fill('#14232e');
	stroke('#31d6c6');
	strokeWeight(1);
	rect(compact ? 12 : 40, compact ? 7 : 34, compact ? 776 : 720, compact ? 436 : 382, 14);
	noStroke();

	fill('#31d6c6');
	textAlign(LEFT, CENTER);
	textStyle(BOLD);
	textSize(compact ? 27 : 18);
	text('ARMARIA DE NINJUTSU', compact ? 32 : 58, compact ? 31 : 57);
	textAlign(RIGHT, CENTER);
	textSize(compact ? 17 : 12);
	fill('#d3e2dd');
	text(`${player.skillPoints} PONTOS  ·  ◉ ${player.coins}`, compact ? 765 : 742, compact ? 31 : 57);

	const categories = [
		{ id: 'powers', label: 'PODERES' },
		{ id: 'equipment', label: 'EQUIPAMENTOS' },
		{ id: 'passives', label: 'PASSIVAS' }
	];
	for (let i = 0; i < categories.length; i++) {
		const active = shopCategory === categories[i].id;
		fill(active ? '#31d6c6' : '#253944');
		const tabX = compact ? 32 + i * 248 : 58 + i * 150;
		const tabWidth = compact ? 230 : 138;
		rect(tabX, compact ? 49 : 73, tabWidth, compact ? 36 : 23, 6);
		fill(active ? '#0d1b20' : '#d3e2dd');
		textAlign(CENTER, CENTER);
		textStyle(BOLD);
		textSize(compact ? 22 : 10);
		text(categories[i].label, tabX + tabWidth / 2, compact ? 67 : 84);
	}

	const allItems = shopItems.filter(item =>
		shopCategory === 'powers' ? item.type === 'skill' || item.type === 'upgrade' :
			shopCategory === 'equipment' ? item.type === 'gear' : item.type === 'passive');
	const pageCount = Math.max(1, Math.ceil(allItems.length / pageSize));
	shopPage = Math.min(shopPage, pageCount - 1);
	const visibleItems = allItems.slice(shopPage * pageSize, (shopPage + 1) * pageSize);
	for (let i = 0; i < visibleItems.length; i++) {
		const item = visibleItems[i];
		const x = cardStartX + (i % columns) * cardStepX;
		const y = cardStartY + Math.floor(i / columns) * cardStepY;
		drawShopCard(item, x, y, cardWidth, cardHeight, compact);
	}

	if (pageCount > 1) {
		textAlign(CENTER, CENTER);
		textStyle(BOLD);
		textSize(compact ? 17 : 10);
		fill('#d3e2dd');
		text('‹', width / 2 - 75, 354);
		text(`PÁG. ${shopPage + 1}/${pageCount}`, width / 2, 354);
		text('›', width / 2 + 75, 354);
	}

	textAlign(CENTER, CENTER);
	textStyle(NORMAL);
	textSize(compact ? 16 : 11);
	fill('#a8bfba');
	text(message && millis() < messageUntil ? message : 'B ou ESC para voltar ao jogo', width / 2, compact ? 422 : 386);
	pop();
}

function drawShopCard(item, x, y, cardWidth, cardHeight, compact) {
	const gearLevel = item.type === 'gear' ? player.gear[item.id] : 0;
	const unlocked = item.type === 'skill' && player.unlocked[item.id];
	const upgradeLevel = item.type === 'upgrade' ? player.upgrades[item.id] : 0;
	const passiveLevel = item.type === 'passive' ? player.passives[item.id] : 0;
	const maxed = (item.type === 'gear' && gearLevel >= item.max) ||
		(item.type === 'upgrade' && upgradeLevel >= item.max) ||
		(item.type === 'passive' && passiveLevel >= item.max);
	const affordable = item.type === 'skill'
		? player.skillPoints >= item.points && player.level >= item.level
		: item.type === 'upgrade'
			? player.skillPoints >= upgradeCost(item.id) && !maxed
			: item.type === 'gear'
				? player.coins >= gearCost(item.id) && !maxed
				: player.skillPoints >= passiveCost(item.id) && player.level >= 3 && !maxed;

	fill('#1e303a');
	stroke(affordable ? '#48646a' : '#30444a');
	strokeWeight(1);
	rect(x, y, cardWidth, cardHeight, 8);
	noStroke();

	fill('#eff6f0');
	textAlign(LEFT, CENTER);
	textStyle(BOLD);
	textSize(compact ? 25 : 11);
	if (compact) text(item.name, x + 14, y + 14);
	else text(item.name, x + 8, y + 14, cardWidth - 16, 22);
	textStyle(NORMAL);
	textSize(compact ? 17 : 9);
	fill('#b6c8c3');
	let description = item.description;
	if (compact) {
		while (textWidth(description) > cardWidth - 28) description = `${description.slice(0, -2)}…`;
		text(description, x + 14, y + 37);
	} else {
		text(description, x + 8, y + 33, cardWidth - 16, 22);
	}

	let status;
	if (item.type === 'skill') {
		status = unlocked ? 'DESBLOQUEADA' :
			player.level < item.level ? `REQUER NÍVEL ${item.level}` : `${item.points} PONTO(S)`;
	} else if (item.type === 'upgrade') {
		status = maxed ? 'NÍVEL MÁXIMO' : `NV ${upgradeLevel}/${item.max}  ·  ${upgradeCost(item.id)} PONTO(S)`;
	} else if (item.type === 'gear') {
		status = maxed ? 'NÍVEL MÁXIMO' :
			`NV ${gearLevel}/${item.max}  ·  ${gearCost(item.id)} MOEDAS`;
	} else {
		status = maxed ? 'NÍVEL MÁXIMO' : `NV ${passiveLevel}/${item.max}  ·  ${passiveCost(item.id)} PONTO(S)`;
	}

	fill(unlocked || maxed ? '#31d6c6' : affordable ? '#f0a85e' : '#71827f');
	textStyle(BOLD);
	textSize(compact ? 16 : 9);
	text(status, x + 14, y + cardHeight - (compact ? 7 : 9));
}

function gearCost(id) {
	const level = player.gear[id];
	const base = { blade: 18, armor: 16, boots: 16, focus: 20, heart: 55, kunai: 22, gauntlets: 24 }[id];
	return base + level * 14;
}

function upgradeCost(id) {
	const level = player.upgrades[id];
	return id === 'doubleShuriken' ? 2 : level + 1;
}

function passiveCost(id) {
	return player.passives[id] + 1;
}

function cooldownMultiplier() {
	return Math.max(0.52, 1 - player.gear.focus * 0.08 - player.passives.chakraFlow * 0.05);
}

function purchaseShopItem(item) {
	if (item.type === 'passive') {
		const level = player.passives[item.id];
		if (level >= item.max) return showMessage('Habilidade passiva no nível máximo.');
		if (player.level < 3) return showMessage('Alcance o nível 3 para desbloquear passivas.');
		const cost = passiveCost(item.id);
		if (player.skillPoints < cost) return showMessage(`Ganhe ${cost} ponto(s) de habilidade.`);
		player.skillPoints -= cost;
		player.passives[item.id] += 1;
		if (item.id === 'scavenger') player.pickupRadius += 18;
		return showMessage(`${item.name} aprimorada!`);
	}

	if (item.type === 'skill') {
		if (player.unlocked[item.id]) return showMessage('Essa habilidade já foi desbloqueada.');
		if (player.level < item.level) return showMessage(`Alcance o nível ${item.level} para desbloquear.`);
		if (player.skillPoints < item.points) return showMessage('Ganhe mais pontos subindo de nível.');

		player.skillPoints -= item.points;
		player.unlocked[item.id] = true;
		return showMessage(`${item.name} desbloqueada!`);
	}

	if (item.type === 'upgrade') {
		const level = player.upgrades[item.id];
		if (level >= item.max) return showMessage('Melhoria no nível máximo.');
		const cost = upgradeCost(item.id);
		if (player.skillPoints < cost) return showMessage(`Ganhe ${cost} ponto(s) de habilidade.`);
		player.skillPoints -= cost;
		player.upgrades[item.id] += 1;
		if (item.id === 'shurikenSpeed') player.shurikenSpeed += 1.5;
		if (item.id === 'rapidFire') player.shurikenCooldown = Math.max(170, player.shurikenCooldown - 55);
		if (item.id === 'doubleShuriken') player.doubleShuriken = true;
		return showMessage(`${item.name} aprimorado!`);
	}

	const level = player.gear[item.id];
	if (level >= item.max) return showMessage('Equipamento no nível máximo.');
	const cost = gearCost(item.id);
	if (player.coins < cost) return showMessage(`Faltam moedas. Custo: ${cost}.`);

	player.coins -= cost;
	player.gear[item.id] += 1;
	if (item.id === 'blade') player.damage += 1;
	if (item.id === 'armor') {
		player.maxHp += 25;
		player.hp += 25;
	}
	if (item.id === 'boots') player.speed += 0.35;
	if (item.id === 'focus') {
		cooldowns.smoke = Math.min(cooldowns.smoke, millis());
		cooldowns.clone = Math.min(cooldowns.clone, millis());
	}
	if (item.id === 'kunai') player.shurikenDamage += 1;
	if (item.id === 'heart') {
		player.maxHp += 100;
		player.hp += 100;
	}
	showMessage(`${item.name} aprimorada!`);
}

function handleShopClick(x, y) {
	const compact = compactHud;
	const columns = compact ? 2 : 4;
	const cardWidth = compact ? 350 : 160;
	const cardHeight = compact ? 68 : 78;
	const cardStepY = compact ? 72 : 88;
	const cardStartX = compact ? 38 : 52;
	const cardStartY = compact ? 99 : 105;
	const cardStepX = compact ? 370 : 174;
	if (y >= (compact ? 49 : 73) && y <= (compact ? 85 : 96)) {
		if (x >= (compact ? 32 : 58) && x <= (compact ? 262 : 196)) shopCategory = 'powers';
		else if (x >= (compact ? 280 : 208) && x <= (compact ? 510 : 346)) shopCategory = 'equipment';
		else if (x >= (compact ? 528 : 358) && x <= (compact ? 758 : 496)) shopCategory = 'passives';
		shopPage = 0;
		return;
	}
	const allItems = shopItems.filter(item =>
		shopCategory === 'powers' ? item.type === 'skill' || item.type === 'upgrade' :
			shopCategory === 'equipment' ? item.type === 'gear' : item.type === 'passive');
	const pageSize = compact ? 6 : 8;
	const pageCount = Math.max(1, Math.ceil(allItems.length / pageSize));
	if (pageCount > 1 && y >= 338 && y <= 370) {
		if (x >= width / 2 - 100 && x <= width / 2 - 50) shopPage = Math.max(0, shopPage - 1);
		else if (x >= width / 2 + 50 && x <= width / 2 + 100) shopPage = Math.min(pageCount - 1, shopPage + 1);
		return;
	}
	const visibleItems = allItems.slice(shopPage * pageSize, (shopPage + 1) * pageSize);
	for (let i = 0; i < visibleItems.length; i++) {
		const cardX = cardStartX + (i % columns) * cardStepX;
		const cardY = cardStartY + Math.floor(i / columns) * cardStepY;
		if (x >= cardX && x <= cardX + cardWidth && y >= cardY && y <= cardY + cardHeight) {
			purchaseShopItem(visibleItems[i]);
			return;
		}
	}
}

function showMessage(text) {
	message = text;
	messageUntil = millis() + 1500;
}

function drawMessage() {
	push();
	rectMode(CENTER);
	noStroke();
	fill(12, 22, 26, 220);
	rect(width / 2, height - 35, 360, 32, 9);
	fill('#f1f5ef');
	textAlign(CENTER, CENTER);
	textSize(13);
	text(message, width / 2, height - 35);
	pop();
}

function keyPressed(event) {
	if (!isGameActive()) return;
	if (event && event.repeat) return false;
	const pressed = key.toLowerCase();
	if (rankingOpen) {
		if (keyCode === 27 || pressed === 'r') toggleRanking();
		return false;
	}
	if (campaignComplete) {
		if (pressed === 'r') restartCampaign();
		return false;
	}
	if (phaseTransitionAt) return false;

	if (pressed === 'r') {
		toggleRanking();
		return false;
	}
	if (pressed === 'b') {
		shopOpen = !shopOpen;
		teleportAiming = false;
		return false;
	}
	if (keyCode === 27 && shopOpen) {
		shopOpen = false;
		return false;
	}
	if (shopOpen && ['1', '2', '3'].includes(pressed)) {
		shopCategory = { '1': 'powers', '2': 'equipment', '3': 'passives' }[pressed];
		shopPage = 0;
		return false;
	}
	if (shopOpen) return false;

	if (teleportAiming && (keyCode === ENTER || keyCode === RETURN)) {
		teleportTo(teleportTarget.x, teleportTarget.y);
		return false;
	}
	if (pressed === ' ' || keyCode === 32) {
		throwShurikenForward();
		return false;
	}
	if (pressed === 'e') beginTeleport();
	if (pressed === 'q') cloneSubstitution();
	if (pressed === 'j') attack('punch', 350, 240, 26);
	if (pressed === 'k') attack('kick', 550, 320, 32);
	if (pressed === 'l') attack('flyingKick', 900, 420, 42);
	if (pressed === 'f') attack('flameArc', 2200, 500, 60);
	if (pressed === 'g') secretPulse();
	if (pressed === 't') chakraBurst();
}

function mousePressed() {
	if (mouseButton !== LEFT) return false;
	if (rankingOpen) return false;
	if (campaignComplete || phaseTransitionAt) return false;

	if (shopOpen) {
		handleShopClick(mouseX, mouseY);
		return false;
	}

	const worldX = mouseX + camera.x;
	const worldY = mouseY + camera.y;
	if (teleportAiming) {
		teleportTo(worldX, worldY);
	} else {
		throwShuriken(worldX, worldY);
	}

	return false;
}

window.ninjaArcadeHold = (direction, isDown) => {
	const keyCode = direction.toUpperCase().charCodeAt(0);
	if (isDown) virtualKeys.add(keyCode);
	else virtualKeys.delete(keyCode);
};

window.ninjaArcadeTap = (action) => {
	if (action === 'ranking') {
		toggleRanking();
		return;
	}
	if (rankingOpen) return;
	if (campaignComplete) {
		if (action === 'r') restartCampaign();
		return;
	}
	if (phaseTransitionAt) return;
	if (action === 'b') {
		shopOpen = !shopOpen;
		teleportAiming = false;
	} else if (shopOpen) {
		return;
	} else if (action === 'shuriken') {
		throwShurikenForward();
	} else if (action === 'teleport-confirm' && teleportAiming) {
		teleportTo(teleportTarget.x, teleportTarget.y);
	} else if (action === 'teleport-confirm') {
		beginTeleport();
	} else if (action === 'e') {
		if (teleportAiming) teleportTo(teleportTarget.x, teleportTarget.y);
		else beginTeleport();
	} else if (action === 'q') cloneSubstitution();
	else if (action === 'j') attack('punch', 350, 240, 26);
	else if (action === 'k') attack('kick', 550, 320, 32);
	else if (action === 'l') attack('flyingKick', 900, 420, 42);
	else if (action === 'f') attack('flameArc', 2200, 500, 60);
	else if (action === 'g') secretPulse();
	else if (action === 't') chakraBurst();
	else if (action === 'attack') mobileAttack();
};
