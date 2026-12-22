// ============================================
// NINJA ARENA: CONTROLES E ESTADO DO JOGO
// ============================================

const width = 800;
const height = 450;
const arena = { left: 18, right: width - 18, top: 96, bottom: height - 18 };
const campaignLength = 50;

const player = {
	x: width / 2,
	y: height / 2 + 20,
	speed: 3.2,
	direction: 'up',
	lastMove: 0,
	invulnerableUntil: 0,
	hp: 100,
	maxHp: 100,
	level: 1,
	xp: 0,
	skillPoints: 0,
	coins: 0,
	damage: 1,
	unlocked: { smoke: false, clone: false, flyingKick: false },
	gear: { blade: 0, armor: 0, boots: 0 }
};

const projectiles = [];
const effects = [];
const clones = [];
const enemies = [];
const dummies = [
	{ x: 175, y: 145, hp: 3, maxHp: 3, hitUntil: 0, respawnAt: 0 },
	{ x: 625, y: 150, hp: 3, maxHp: 3, hitUntil: 0, respawnAt: 0 },
	{ x: 400, y: 350, hp: 3, maxHp: 3, hitUntil: 0, respawnAt: 0 }
];
let teleportAiming = false;
let shopOpen = false;
let lastEnemySpawn = -4200;
let cooldowns = { shuriken: 0, smoke: 0, clone: 0, punch: 0, kick: 0, flyingKick: 0 };
let message = '';
let messageUntil = 0;
let campaignPhase = 1;
let phaseKills = 0;
let phaseTransitionAt = 0;
let campaignComplete = false;
let phaseUIState = '';
const virtualKeys = new Set();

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
	canvas.elt.setAttribute('aria-label', 'Arena de ninja vista de cima. Use WASD ou as setas para jogar.');
	canvas.elt.setAttribute('role', 'img');
}

function draw() {
	const now = millis();

	// O chão usa uma única cor; os detalhes do jogo ficam por cima dela.
	background('#263b3b');
	drawArena();
	updateDummies(now);
	drawDummies(now);
	if (!shopOpen && !campaignComplete && !phaseTransitionAt) {
		updatePlayer(now);
		updateEnemies(now);
		updateProjectiles(now);
		spawnEnemies(now);
	}
	updateCampaign(now);
	drawEnemies(now);
	drawClones(now);
	drawEffects(now);
	drawProjectiles();
	drawPlayer(now);
	drawHud(now);

	if (teleportAiming) drawTeleportTarget();
	if (message && now < messageUntil) drawMessage();
	if (shopOpen) drawShop();
	if (campaignComplete) drawCampaignOverlay();
	updateCampaignUI();
}


// ============================================
// ARENA E PERSONAGEM
// ============================================

function drawArena() {
	noFill();
	stroke('#506765');
	strokeWeight(2);
	rect(9, 9, width - 18, height - 18, 12);

	// Marcas discretas nos cantos dão acabamento sem mudar a cor do chão.
	stroke('#78908a');
	strokeWeight(3);
	for (const x of [25, width - 25]) {
		for (const y of [25, height - 25]) {
			line(x - 7, y, x + 7, y);
			line(x, y - 7, x, y + 7);
		}
	}
}

function updatePlayer(now) {
	if (shopOpen) return;

	let moveX = 0;
	let moveY = 0;

	if (isControlDown(LEFT_ARROW, 65)) moveX -= 1;
	if (isControlDown(RIGHT_ARROW, 68)) moveX += 1;
	if (isControlDown(UP_ARROW, 87)) moveY -= 1;
	if (isControlDown(DOWN_ARROW, 83)) moveY += 1;

	if (moveX !== 0 && moveY !== 0) {
		moveX *= Math.SQRT1_2;
		moveY *= Math.SQRT1_2;
	}

	if (moveX < 0) player.direction = 'left';
	if (moveX > 0) player.direction = 'right';
	if (moveY < 0) player.direction = 'up';
	if (moveY > 0) player.direction = 'down';

	if (moveX !== 0 || moveY !== 0) {
		player.x = constrain(player.x + moveX * player.speed, arena.left + 15, arena.right - 15);
		player.y = constrain(player.y + moveY * player.speed, arena.top + 15, arena.bottom - 15);
		player.lastMove = now;
	}
}

function drawPlayer(now) {
	const facing = directionVectors[player.direction];
	const angle = Math.atan2(facing.y, facing.x) + HALF_PI;
	const moving = now - player.lastMove < 140;
	const bob = moving ? Math.sin(now / 55) * 1.5 : 0;
	const blinking = now < player.invulnerableUntil && Math.floor(now / 65) % 2 === 0;

	if (blinking) return;

	push();
	translate(player.x, player.y + bob);
	rotate(angle);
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
	fill('#f0a85e');
	triangle(0, -22, -4, -16, 4, -16);
	fill('#546b7d');
	ellipse(-12, 3, 6, 11);
	ellipse(12, 3, 6, 11);
	pop();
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

function damageDummy(dummy, now) {
	dummy.hp -= player.damage;
	dummy.hitUntil = now + 180;
	effects.push({ type: 'spark', x: dummy.x, y: dummy.y, starts: now, duration: 260 });

	if (dummy.hp <= 0) {
		dummy.respawnAt = now + 2200;
		gainXp(5);
		showMessage('Alvo destruído! +5 XP');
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
	for (let attempt = 0; attempt < 8; attempt++) {
		const edge = Math.floor(Math.random() * 4);
		x = edge < 2 ? random(arena.left + 25, arena.right - 25) :
			(edge === 2 ? arena.left + 20 : arena.right - 20);
		y = edge >= 2 ? random(arena.top + 25, arena.bottom - 25) :
			(edge === 0 ? arena.top + 20 : arena.bottom - 20);
		if (Math.hypot(x - player.x, y - player.y) > 125) break;
	}

	const isBoss = campaignPhase % 10 === 0 && phaseKills === 0 && enemies.length === 0;
	const baseHp = 3 + Math.floor((campaignPhase - 1) / 12);
	const hp = baseHp + (isBoss ? 5 + Math.floor(campaignPhase / 10) : 0);
	enemies.push({
		x, y, hp, maxHp: hp, isBoss,
		speed: Math.min(1.4, 0.65 + campaignPhase * 0.012 + Math.random() * 0.2),
		attackAt: 0,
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

		if (distance > 28) {
			enemy.x += dx / distance * enemy.speed;
			enemy.y += dy / distance * enemy.speed;
		} else if (now >= enemy.attackAt && now >= player.invulnerableUntil) {
			player.hp -= 12;
			player.invulnerableUntil = now + 650;
			enemy.attackAt = now + 950;
			effects.push({ type: 'spark', x: player.x, y: player.y, starts: now, duration: 240 });

			if (player.hp <= 0) {
				player.hp = player.maxHp;
				player.x = width / 2;
				player.y = height / 2;
				player.invulnerableUntil = now + 1800;
				showMessage('Reinicialização! Você voltou com vida cheia.');
			}
		}
	}
}

function drawEnemies(now) {
	for (const enemy of enemies) {
		const flashing = now < enemy.hitUntil;
		const pulse = Math.sin(now / 130 + enemy.phase) * 2;
		push();
		translate(enemy.x, enemy.y);
		noStroke();
		fill(0, 0, 0, 70);
		ellipse(2, 14, 33, 13);
		fill(flashing ? '#fff1c1' : enemy.isBoss ? '#56364b' : '#28364b');
		ellipse(0, 0, enemy.isBoss ? 42 : 30, enemy.isBoss ? 42 : 30);
		fill('#121b29');
		ellipse(0, 0, enemy.isBoss ? 30 : 21, enemy.isBoss ? 30 : 21);
		fill(flashing ? '#ffffff' : enemy.isBoss ? '#ff9d67' : '#ff6b73');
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
			text('GUARDIÃO', 0, -29);
		}
		rectMode(CORNER);
		pop();
	}
}

function damageEnemy(enemy, now) {
	enemy.hp -= player.damage;
	enemy.hitUntil = now + 170;
	effects.push({ type: 'spark', x: enemy.x, y: enemy.y, starts: now, duration: 260 });

	if (enemy.hp <= 0) {
		enemies.splice(enemies.indexOf(enemy), 1);
		player.coins += enemy.isBoss ? 18 : 6;
		gainXp(10);
		phaseKills += 1;
		const required = enemiesRequiredForPhase(campaignPhase);
		if (phaseKills >= required && enemies.length === 0) {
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
	if (!phaseTransitionAt || now < phaseTransitionAt) return;

	phaseTransitionAt = 0;
	if (campaignPhase >= campaignLength) {
		campaignComplete = true;
		return;
	}

	campaignPhase += 1;
	phaseKills = 0;
	enemies.length = 0;
	projectiles.length = 0;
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

function restartCampaign() {
	campaignPhase = 1;
	phaseKills = 0;
	phaseTransitionAt = 0;
	campaignComplete = false;
	phaseUIState = '';
	player.x = width / 2;
	player.y = height / 2 + 20;
	player.hp = 100;
	player.maxHp = 100;
	player.invulnerableUntil = 0;
	player.level = 1;
	player.xp = 0;
	player.skillPoints = 0;
	player.coins = 0;
	player.damage = 1;
	player.speed = 3.2;
	player.unlocked = { smoke: false, clone: false, flyingKick: false };
	player.gear = { blade: 0, armor: 0, boots: 0 };
	cooldowns = { shuriken: 0, smoke: 0, clone: 0, punch: 0, kick: 0, flyingKick: 0 };
	shopOpen = false;
	teleportAiming = false;
	enemies.length = 0;
	projectiles.length = 0;
	effects.length = 0;
	clones.length = 0;
	lastEnemySpawn = -4200;
	for (const dummy of dummies) {
		dummy.hp = dummy.maxHp;
		dummy.respawnAt = 0;
	}
}

function isControlDown(keyCode, letterCode) {
	return keyIsDown(keyCode) || virtualKeys.has(letterCode);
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
		player.hp = Math.min(player.maxHp, player.hp + 5);
		showMessage(`Nível ${player.level}! +1 ponto de habilidade.`);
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

	const speed = 8;
	projectiles.push({
		x: player.x,
		y: player.y,
		vx: dx / distance * speed,
		vy: dy / distance * speed,
		angle: 0,
		expires: now + 1300
	});
	cooldowns.shuriken = now + 350;
	effects.push({ type: 'spark', x: player.x, y: player.y, starts: now, duration: 180 });
}

function updateProjectiles(now) {
	for (let i = projectiles.length - 1; i >= 0; i--) {
		const shuriken = projectiles[i];
		shuriken.x += shuriken.vx;
		shuriken.y += shuriken.vy;
		shuriken.angle += 0.3;

		const target = dummies.find(dummy => !dummy.respawnAt &&
			Math.hypot(dummy.x - shuriken.x, dummy.y - shuriken.y) < 18);
		const enemy = enemies.find(mob => Math.hypot(mob.x - shuriken.x, mob.y - shuriken.y) < 19);

		if (target) {
			damageDummy(target, now);
			projectiles.splice(i, 1);
		} else if (enemy) {
			damageEnemy(enemy, now);
			projectiles.splice(i, 1);
		} else if (now > shuriken.expires || shuriken.x < 10 || shuriken.x > width - 10 ||
			shuriken.y < 10 || shuriken.y > height - 10) {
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
	showMessage('Clique no mapa para escolher onde surgir.');
}

function teleportTo(targetX, targetY) {
	const now = millis();
	if (targetX < arena.left + 18 || targetX > arena.right - 18 ||
		targetY < arena.top + 18 || targetY > arena.bottom - 18) {
		return showMessage('Escolha um ponto dentro da arena.');
	}

	effects.push({ type: 'smoke', x: player.x, y: player.y, starts: now, duration: 650 });
	player.x = targetX;
	player.y = targetY;
	player.invulnerableUntil = now + 450;
	effects.push({ type: 'smoke', x: player.x, y: player.y, starts: now, duration: 650 });
	cooldowns.smoke = now + 4500;
	teleportAiming = false;
	showMessage('Fuuush! Teletransporte!');
}

function drawTeleportTarget() {
	const insideArena = mouseX >= arena.left && mouseX <= arena.right &&
		mouseY >= arena.top && mouseY <= arena.bottom;

	push();
	noFill();
	stroke(insideArena ? '#9af0c1' : '#f08c83');
	strokeWeight(2);
	circle(mouseX, mouseY, 34 + Math.sin(millis() / 100) * 4);
	line(mouseX - 23, mouseY, mouseX + 23, mouseY);
	line(mouseX, mouseY - 23, mouseX, mouseY + 23);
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

	player.x = constrain(player.x - facing.x * 72, arena.left + 15, arena.right - 15);
	player.y = constrain(player.y - facing.y * 72, arena.top + 15, arena.bottom - 15);
	player.invulnerableUntil = now + 550;
	effects.push({ type: 'smoke', x: player.x, y: player.y, starts: now, duration: 500 });

	cooldowns.clone = now + 3000;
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
	rotate(Math.atan2(facing.y, facing.x) + HALF_PI);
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
	fill('#f0a85e');
	triangle(0, -22, -4, -16, 4, -16);
	rectMode(CORNER);
	pop();
}


// ============================================
// GOLPES E EFEITOS VISUAIS
// ============================================

function attack(type, cooldown, duration, distance) {
	const now = millis();
	if (type === 'flyingKick' && !player.unlocked.flyingKick) {
		return showMessage('Voadeira bloqueada: abra a loja com B.');
	}
	if (now < cooldowns[type]) return showMessage('Esse golpe ainda está recarregando!');

	const facing = directionVectors[player.direction];
	effects.push({
		type,
		x: player.x + facing.x * distance,
		y: player.y + facing.y * distance,
		direction: player.direction,
		starts: now,
		duration
	});

	const ranges = { punch: 55, kick: 72, flyingKick: 105 };
	const range = ranges[type];
	const candidates = [
		...dummies.filter(dummy => !dummy.respawnAt),
		...enemies
	].map(target => {
		const dx = target.x - player.x;
		const dy = target.y - player.y;
		const forward = dx * facing.x + dy * facing.y;
		const side = Math.abs(dx * facing.y - dy * facing.x);
		return { target, forward, side };
	}).filter(hit => hit.forward > 0 && hit.forward < range && hit.side < 25)
		.sort((a, b) => a.forward - b.forward);

	if (candidates.length) {
		if (dummies.includes(candidates[0].target)) damageDummy(candidates[0].target, now);
		else damageEnemy(candidates[0].target, now);
	}

	if (type === 'flyingKick') {
		player.x = constrain(player.x + facing.x * 26, arena.left + 15, arena.right - 15);
		player.y = constrain(player.y + facing.y * 26, arena.top + 15, arena.bottom - 15);
	}
	cooldowns[type] = now + cooldown;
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
		} else {
			drawAttackEffect(effect, progress);
		}

		pop();
	}
}

function drawAttackEffect(effect, progress) {
	const facing = directionVectors[effect.direction];
	const angle = Math.atan2(facing.y, facing.x);
	const reach = effect.type === 'flyingKick' ? 42 : effect.type === 'kick' ? 32 : 25;

	push();
	rotate(angle);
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
	rect(14, 10, width - 28, 76, 10);

	textAlign(LEFT, CENTER);
	textStyle(BOLD);
	textSize(13);
	fill('#f0a85e');
	text(`LV ${player.level}`, 25, 28);

	textStyle(NORMAL);
	textSize(10);
	fill('#c0d0d2');
	text('HP', 76, 27);
	drawMeter(96, 22, 118, 9, player.hp / player.maxHp, '#f27779');
	text(`${Math.ceil(player.hp)}/${player.maxHp}`, 219, 27);

	fill('#c0d0d2');
	text('XP', 264, 27);
	drawMeter(285, 22, 105, 9, player.xp / xpForNextLevel(), '#31d6c6');
	text(`${player.xp}/${xpForNextLevel()}`, 395, 27);

	fill('#f0c77c');
	text(`◉ ${player.coins}`, 457, 27);
	fill('#c7b1ff');
	text(`✦ ${player.skillPoints}`, 526, 27);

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
		[withCooldown('CLIQUE · SHURIKEN', 'shuriken'), true],
		[withCooldown('E · FUMAÇA', 'smoke'), player.unlocked.smoke],
		[withCooldown('Q · CLONE', 'clone'), player.unlocked.clone],
		['J · SOCO', true],
		['K · CHUTE', true],
		[withCooldown('L · VOADEIRA', 'flyingKick'), player.unlocked.flyingKick]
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
	{ id: 'blade', type: 'gear', name: 'Lâmina de plasma', description: '+1 de dano por melhoria.', max: 3 },
	{ id: 'armor', type: 'gear', name: 'Armadura modular', description: '+25 de vida máxima.', max: 3 },
	{ id: 'boots', type: 'gear', name: 'Botas vetoriais', description: '+velocidade de movimento.', max: 3 }
];

function drawShop() {
	push();
	noStroke();
	fill(4, 10, 17, 205);
	rect(0, 0, width, height);

	fill('#14232e');
	stroke('#31d6c6');
	strokeWeight(1);
	rect(62, 54, 676, 342, 14);
	noStroke();

	fill('#31d6c6');
	textAlign(LEFT, CENTER);
	textStyle(BOLD);
	textSize(18);
	text('ARMARIA DE NINJUTSU', 82, 82);
	textAlign(RIGHT, CENTER);
	textSize(12);
	fill('#d3e2dd');
	text(`${player.skillPoints} PONTOS  ·  ◉ ${player.coins} MOEDAS`, 710, 82);

	textAlign(LEFT, CENTER);
	textStyle(BOLD);
	textSize(10);
	fill('#91aaa8');
	text('HABILIDADES  ·  GASTAM PONTOS DE HABILIDADE', 82, 105);
	text('EQUIPAMENTOS  ·  GASTAM MOEDAS', 82, 239);

	for (let i = 0; i < shopItems.length; i++) {
		const item = shopItems[i];
		const x = 78 + (i % 3) * 216;
		const y = i < 3 ? 117 : 250;
		drawShopCard(item, x, y);
	}

	textAlign(CENTER, CENTER);
	textStyle(NORMAL);
	textSize(11);
	fill('#a8bfba');
	text(message && millis() < messageUntil ? message : 'B ou ESC para voltar ao jogo', width / 2, 382);
	pop();
}

function drawShopCard(item, x, y) {
	const gearLevel = item.type === 'gear' ? player.gear[item.id] : 0;
	const unlocked = item.type === 'skill' && player.unlocked[item.id];
	const maxed = item.type === 'gear' && gearLevel >= item.max;
	const affordable = item.type === 'skill'
		? player.skillPoints >= item.points && player.level >= item.level
		: player.coins >= gearCost(item.id) && !maxed;

	fill('#1e303a');
	stroke(affordable ? '#48646a' : '#30444a');
	strokeWeight(1);
	rect(x, y, 204, 119, 10);
	noStroke();

	fill('#eff6f0');
	textAlign(LEFT, CENTER);
	textStyle(BOLD);
	textSize(13);
	text(item.name, x + 12, y + 20);
	textStyle(NORMAL);
	textSize(10);
	fill('#b6c8c3');
	text(item.description, x + 12, y + 42, 180, 25);

	let status;
	if (item.type === 'skill') {
		status = unlocked ? 'DESBLOQUEADA' :
			player.level < item.level ? `REQUER NÍVEL ${item.level}` : `${item.points} PONTO(S)`;
	} else {
		status = maxed ? 'NÍVEL MÁXIMO' :
			`NV ${gearLevel}/${item.max}  ·  ${gearCost(item.id)} MOEDAS`;
	}

	fill(unlocked || maxed ? '#31d6c6' : affordable ? '#f0a85e' : '#71827f');
	textStyle(BOLD);
	textSize(10);
	text(status, x + 12, y + 86);
	fill('#8fa6a1');
	textAlign(RIGHT, CENTER);
	textSize(9);
	text('CLIQUE PARA COMPRAR', x + 192, y + 105);
}

function gearCost(id) {
	const level = player.gear[id];
	const base = { blade: 18, armor: 16, boots: 16 }[id];
	return base + level * 14;
}

function purchaseShopItem(item) {
	if (item.type === 'skill') {
		if (player.unlocked[item.id]) return showMessage('Essa habilidade já foi desbloqueada.');
		if (player.level < item.level) return showMessage(`Alcance o nível ${item.level} para desbloquear.`);
		if (player.skillPoints < item.points) return showMessage('Ganhe mais pontos subindo de nível.');

		player.skillPoints -= item.points;
		player.unlocked[item.id] = true;
		return showMessage(`${item.name} desbloqueada!`);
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
	showMessage(`${item.name} aprimorada!`);
}

function handleShopClick(x, y) {
	for (let i = 0; i < shopItems.length; i++) {
		const cardX = 78 + (i % 3) * 216;
		const cardY = i < 3 ? 117 : 250;
		if (x >= cardX && x <= cardX + 204 && y >= cardY && y <= cardY + 119) {
			purchaseShopItem(shopItems[i]);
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

function keyPressed() {
	const pressed = key.toLowerCase();
	if (campaignComplete) {
		if (pressed === 'r') restartCampaign();
		return false;
	}
	if (phaseTransitionAt) return false;

	if (pressed === 'b') {
		shopOpen = !shopOpen;
		teleportAiming = false;
		return false;
	}
	if (keyCode === 27 && shopOpen) {
		shopOpen = false;
		return false;
	}
	if (shopOpen) return false;

	if (pressed === 'e') beginTeleport();
	if (pressed === 'q') cloneSubstitution();
	if (pressed === 'j') attack('punch', 350, 240, 26);
	if (pressed === 'k') attack('kick', 550, 320, 32);
	if (pressed === 'l') attack('flyingKick', 900, 420, 42);
}

function mousePressed() {
	if (mouseButton !== LEFT) return false;
	if (campaignComplete || phaseTransitionAt) return false;

	if (shopOpen) {
		handleShopClick(mouseX, mouseY);
		return false;
	}

	if (teleportAiming) {
		teleportTo(mouseX, mouseY);
	} else {
		throwShuriken(mouseX, mouseY);
	}

	return false;
}

window.ninjaArcadeHold = (direction, isDown) => {
	const keyCode = direction.toLowerCase().charCodeAt(0);
	if (isDown) virtualKeys.add(keyCode);
	else virtualKeys.delete(keyCode);
};

window.ninjaArcadeTap = (action) => {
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
	} else if (action === 'e') beginTeleport();
	else if (action === 'q') cloneSubstitution();
	else if (action === 'j') attack('punch', 350, 240, 26);
	else if (action === 'k') attack('kick', 550, 320, 32);
	else if (action === 'l') attack('flyingKick', 900, 420, 42);
};
