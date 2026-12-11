(function () {
	'use strict';

	var config = window.dotziPacman || {};
	var I = config.i18n || {};

	var ghostSpeedRatios = [0, 0.5, 0.65, 0.8, 0.95, 1.1];
	var ghostColors = ['#ef4444', '#f472b6', '#22d3ee', '#f97316'];

	function randomName() {
		var adjectives = ['Flotter', 'Glücklicher', 'Kleiner', 'Fröhlicher', 'Kosmischer', 'Wilder', 'Heller'];
		var nouns = ['Punkt', 'Geist', 'Pixel', 'Spieler', 'Geisterjäger', 'Läufer', 'Spielhallenheld'];
		var name = adjectives[Math.floor(Math.random() * adjectives.length)] +
			nouns[Math.floor(Math.random() * nouns.length)] +
			'-' + Math.floor(100 + Math.random() * 900);
		try {
			if (!localStorage.getItem('dotziPacmanName')) {
				localStorage.setItem('dotziPacmanName', name);
			}
			return localStorage.getItem('dotziPacmanName');
		} catch (e) {
			return name;
		}
	}

	document.querySelectorAll('.dotzi-pacman-game').forEach(function (root) {
		var map = [];
		var cols = 21;
		var rows = 21;
		var tile = 20;
		var maxLevels = ghostSpeedRatios.length - 1;
		var levelMaps = Array.isArray(config.levelMaps) ? config.levelMaps : [];
		var initialMoveInterval = Math.max(100, Math.min(600, parseInt(config.initialSpeed, 10) || 250));
		var moveInterval = initialMoveInterval;
		var powerDuration = Math.max(1, Math.min(30, parseInt(config.powerDuration, 10) || 6)) * 1000;
		var initialLives = 3;
		var soundVolume = getVolume(config.soundVolume, 80);
		var musicVolume = getVolume(config.musicVolume, 25);
		var pacmanSize = 18;

		root.innerHTML =
			'<div class="dotzi-pacman-layout">' +
				'<div>' +
					'<div class="dotzi-pacman-life-bar" role="img"></div>' +
					'<div class="dotzi-pacman-board-wrap"><canvas class="dotzi-pacman-board" aria-label="' + escapeHtml(I.game || 'Pac-Man-Spiel') + '"></canvas>' +
						'<div class="dotzi-pacman-overlay"><h2>' + escapeHtml(I.start || 'Spiel starten') + '</h2>' +
						'<button type="button" class="dotzi-pacman-button"></button></div></div>' +
					'<div class="dotzi-pacman-audio-controls">' +
						'<button type="button" class="dotzi-pacman-music-toggle"></button>' +
						'<button type="button" class="dotzi-pacman-sound-toggle"></button>' +
					'</div>' +
					'<div class="dotzi-pacman-mobile-controls" aria-label="' + escapeHtml(I.controls || 'Spielsteuerung') + '">' +
						'<button type="button" data-dir="up" aria-label="' + escapeHtml(I.up || 'Nach oben') + '">&#8593;</button>' +
						'<button type="button" data-dir="left" aria-label="' + escapeHtml(I.left || 'Nach links') + '">&#8592;</button>' +
						'<button type="button" data-dir="down" aria-label="' + escapeHtml(I.down || 'Nach unten') + '">&#8595;</button>' +
						'<button type="button" data-dir="right" aria-label="' + escapeHtml(I.right || 'Nach rechts') + '">&#8594;</button>' +
					'</div>' +
				'</div>' +
				'<aside class="dotzi-pacman-sidebar">' +
					'<div class="dotzi-pacman-stats"><span>' + escapeHtml(I.score || 'Punkte') + ': <b class="dotzi-pacman-score">0</b></span>' +
						'<span>' + escapeHtml(I.level || 'Level') + ': <b class="dotzi-pacman-level">1</b></span>' +
						'<span>' + escapeHtml(I.highScore || 'Rekord') + ': <b class="dotzi-pacman-best">0</b></span></div>' +
					'<div class="dotzi-pacman-ranking"><h3>' + escapeHtml(I.ranking || 'Ruhmeshalle') + '</h3><ol></ol></div>' +
				'</aside>' +
			'</div>';

		var board = root.querySelector('.dotzi-pacman-board');
		var boardCtx = board.getContext('2d');
		var boardWrap = root.querySelector('.dotzi-pacman-board-wrap');
		var overlay = root.querySelector('.dotzi-pacman-overlay');
		var startButton = root.querySelector('.dotzi-pacman-button');
		var soundButton = root.querySelector('.dotzi-pacman-sound-toggle');
		var musicButton = root.querySelector('.dotzi-pacman-music-toggle');
		var scoreEl = root.querySelector('.dotzi-pacman-score');
		var levelEl = root.querySelector('.dotzi-pacman-level');
		var lifeBar = root.querySelector('.dotzi-pacman-life-bar');
		var bestEl = root.querySelector('.dotzi-pacman-best');
		var rankingList = root.querySelector('.dotzi-pacman-ranking ol');

		var dots = [];
		var pacman;
		var ghosts;
		var ghostHome;
		var score = 0;
		var currentLevel = 1;
		var lives = initialLives;
		var awaitingContinue = false;
		var awaitingLevelContinue = false;
		var best = 0;
		var running = false;
		var pacmanImage = null;
		var playerName = config.userName || randomName();
		var lastFrame = 0;
		var moveAccumulator = 0;
		var vulnerableUntil = 0;
		var ghostMoveAccumulator = 0;
		var respawnProtectedUntil = 0;
		var AudioContextClass = window.AudioContext || window.webkitAudioContext;
		var audioContext = null;
		var soundEnabled = true;
		var musicEnabled = true;
		var musicTimer = null;
		var musicStep = 0;
		var customMusic = null;
		var wakaIndex = 0;
		var lastPelletSoundAt = 0;

		function getVolume(value, fallback) {
			var parsed = parseInt(value, 10);
			return (isNaN(parsed) ? fallback : Math.max(0, Math.min(100, parsed))) / 100;
		}

		try {
			soundEnabled = localStorage.getItem('dotziPacmanSound') !== 'off';
			musicEnabled = localStorage.getItem('dotziPacmanMusic') !== 'off';
		} catch (e) {}
		if (config.backgroundMusic) {
			customMusic = new Audio(config.backgroundMusic);
			customMusic.loop = true;
			customMusic.preload = 'none';
			customMusic.volume = musicVolume;
		}

		function updateSoundButton() {
			soundButton.textContent = soundEnabled ? (I.soundOn || 'Ton: an') : (I.soundOff || 'Ton: aus');
			soundButton.setAttribute('aria-pressed', soundEnabled ? 'true' : 'false');
			musicButton.textContent = musicEnabled ? (I.musicOn || 'Musik: an') : (I.musicOff || 'Musik: aus');
			musicButton.setAttribute('aria-pressed', musicEnabled ? 'true' : 'false');
			if (!AudioContextClass) {
				soundButton.disabled = true;
				soundButton.title = I.soundUnavailable || 'Dieser Browser unterstützt keine Audiowiedergabe.';
			}
			musicButton.disabled = !AudioContextClass && !customMusic;
			if (musicButton.disabled) musicButton.title = I.soundUnavailable || 'Dieser Browser unterstützt keine Audiowiedergabe.';
		}

		function getAudioContext() {
			if ((!soundEnabled && !musicEnabled) || !AudioContextClass) return null;
			if (!audioContext) audioContext = new AudioContextClass();
			if (audioContext.state === 'suspended') audioContext.resume();
			return audioContext;
		}

		function playTone(frequency, duration, offset, volume, endFrequency, waveform, volumeScale) {
			var context = getAudioContext();
			if (!context) return;

			var oscillator = context.createOscillator();
			var gain = context.createGain();
			var startAt = context.currentTime + (offset || 0);
			var endAt = startAt + duration;

			oscillator.type = waveform || 'square';
			oscillator.frequency.setValueAtTime(frequency, startAt);
			if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, endAt);
			var scaledVolume = volume * (volumeScale === undefined ? 1 : volumeScale);
			gain.gain.setValueAtTime(scaledVolume, startAt);
			if (scaledVolume > 0) {
				gain.gain.exponentialRampToValueAtTime(0.001, endAt);
			} else {
				gain.gain.setValueAtTime(0, endAt);
			}
			oscillator.connect(gain);
			gain.connect(context.destination);
			oscillator.start(startAt);
			oscillator.stop(endAt);
		}

		function stopMusic() {
			if (musicTimer) {
				window.clearInterval(musicTimer);
				musicTimer = null;
			}
			if (customMusic) customMusic.pause();
		}

		function playMusicStep() {
			if (!musicEnabled || !running || !getAudioContext()) return;

			var melody = [392, 587, 523, 784, 698, 587, 440, 523, 392, 523, 659, 587, 440, 523, 349, 392];
			var bass = [98, 110, 82, 98];
			var step = musicStep % melody.length;
			playTone(melody[step], 0.18, 0, 0.012, null, 'triangle', musicVolume);
			if (step % 4 === 0) {
				playTone(bass[Math.floor(step / 4) % bass.length], 0.36, 0, 0.018, null, 'square', musicVolume);
			}
			musicStep = (step + 1) % melody.length;
		}

		function startMusic() {
			stopMusic();
			if (!musicEnabled || !running) return;
			if (customMusic) {
				var playback = customMusic.play();
				if (playback && playback.catch) {
					playback.catch(function (error) {
						console.error('Dotzi Pacman could not play the selected background music.', error);
					});
				}
				return;
			}
			if (!getAudioContext()) return;
			musicStep = 0;
			playMusicStep();
			musicTimer = window.setInterval(playMusicStep, 220);
		}

		function playSound(name) {
			if (!soundEnabled) return;
			if (!getAudioContext()) return;

			if (name === 'pellet') {
				var now = Date.now();
				if (now - lastPelletSoundAt < 90) return;
				lastPelletSoundAt = now;
				playTone(wakaIndex++ % 2 ? 300 : 390, 0.07, 0, 0.035, null, null, soundVolume);
			} else if (name === 'power') {
				playTone(260, 0.12, 0, 0.05, 520, null, soundVolume);
				playTone(390, 0.12, 0.1, 0.05, 780, null, soundVolume);
				playTone(520, 0.16, 0.2, 0.05, 1040, null, soundVolume);
			} else if (name === 'ghost') {
				playTone(520, 0.09, 0, 0.045, null, null, soundVolume);
				playTone(780, 0.09, 0.07, 0.045, null, null, soundVolume);
				playTone(1040, 0.13, 0.14, 0.045, null, null, soundVolume);
			} else if (name === 'death') {
				playTone(520, 0.18, 0, 0.05, 390, null, soundVolume);
				playTone(390, 0.18, 0.16, 0.05, 260, null, soundVolume);
				playTone(260, 0.25, 0.32, 0.05, 130, null, soundVolume);
			} else if (name === 'win') {
				playTone(520, 0.12, 0, 0.045, null, null, soundVolume);
				playTone(660, 0.12, 0.1, 0.045, null, null, soundVolume);
				playTone(780, 0.2, 0.2, 0.045, null, null, soundVolume);
			} else if (name === 'start') {
				playTone(440, 0.08, 0, 0.035, null, null, soundVolume);
			}
		}

		try {
			var scoreResetToken = String(config.scoreResetToken || '0');
			var previousResetToken = localStorage.getItem('dotziPacmanScoreResetToken');
			if (scoreResetToken !== '0' && previousResetToken !== scoreResetToken) {
				localStorage.removeItem('dotziPacmanBest');
			}
			localStorage.setItem('dotziPacmanScoreResetToken', scoreResetToken);
			best = parseInt(localStorage.getItem('dotziPacmanBest') || '0', 10);
		} catch (e) {}
		bestEl.textContent = String(best);

		function escapeHtml(value) {
			var div = document.createElement('div');
			div.textContent = String(value);
			return div.innerHTML;
		}

		function getLevelSolvedMessage(level) {
			return (I.levelSolved || 'Du hast das Level {level} von {maxLevel} gelöst. Noch {remaining} Level bis zum Sieg!')
				.replace('{level}', String(level))
				.replace('{maxLevel}', String(maxLevels))
				.replace('{remaining}', String(maxLevels - level));
		}

		function getLivesRemainingMessage() {
			return (I.livesRemaining || 'Noch {lives} von {maxLives} Leben übrig!')
				.replace('{lives}', String(lives))
				.replace('{maxLives}', String(initialLives));
		}

		function setLevel(level) {
			currentLevel = level;
			var source = levelMaps[level - 1];
			if (!Array.isArray(source) || source.length !== 21 || source.some(function (row) {
				return !Array.isArray(row) || row.length !== 21;
			})) {
				console.error('Dotzi Pacman konnte Level ' + level + ' nicht laden: Die Levelkarte fehlt oder ist fehlerhaft.');
				return false;
			}
			map = source.map(function (row) { return row.slice(); });
			rows = map.length;
			cols = map[0].length;
			boardWrap.style.aspectRatio = cols + ' / ' + rows;
			moveInterval = Math.max(80, initialMoveInterval * (1 - 0.04 * (currentLevel - 1)));
			levelEl.textContent = String(currentLevel);
			return true;
		}

		function resetDots() {
			dots = [];
			for (var y = 0; y < rows; y++) {
				for (var x = 0; x < cols; x++) {
					if (map[y][x] === 3) dots.push({ x: x, y: y, power: false });
					if (map[y][x] === 2) dots.push({ x: x, y: y, power: true });
				}
			}
		}

		function resetGame() {
			if (!setLevel(1)) return false;
			resetDots();
			resetPositions();
			score = 0;
			scoreEl.textContent = '0';
			awaitingContinue = false;
			awaitingLevelContinue = false;
			vulnerableUntil = 0;
			ghostMoveAccumulator = 0;
			respawnProtectedUntil = 0;
			pacmanImage = null;
			if (config.icons && config.icons.length) {
				var url = config.icons[Math.floor(Math.random() * config.icons.length)];
				var selectedImage = new Image();
				pacmanImage = selectedImage;
				selectedImage.onload = function () {
					if (pacmanImage === selectedImage) renderLives();
				};
				selectedImage.onerror = function () {
					if (pacmanImage === selectedImage) {
						pacmanImage = null;
						renderLives();
					}
				};
				selectedImage.src = url;
			}
			setLives(initialLives);
			return true;
		}

		function updateLifeIconSize() {
			var scale = board.clientWidth / board.width;
			if (!isFinite(scale) || scale <= 0) return;

			var size = pacmanSize * scale;
			var current = parseFloat(lifeBar.style.getPropertyValue('--dotzi-pacman-life-size'));
			if (!isFinite(current) || Math.abs(current - size) > 0.1) {
				lifeBar.style.setProperty('--dotzi-pacman-life-size', size + 'px');
			}
		}

		function renderLives() {
			lifeBar.innerHTML = '';
			lifeBar.setAttribute('aria-label', (I.lives || 'Leben') + ': ' + lives);
			updateLifeIconSize();
			for (var i = 0; i < lives; i++) {
				var icon = document.createElement('span');
				icon.className = 'dotzi-pacman-life-icon';
				icon.setAttribute('aria-hidden', 'true');
				if (pacmanImage && pacmanImage.complete && pacmanImage.naturalWidth) {
					icon.classList.add('dotzi-pacman-life-icon-custom');
					var image = document.createElement('img');
					image.src = pacmanImage.src;
					image.alt = '';
					icon.appendChild(image);
				}
				lifeBar.appendChild(icon);
			}
		}

		function setLives(value) {
			lives = Math.max(0, Math.min(initialLives, value));
			renderLives();
		}

		function resetPositions() {
			var pacmanStart = null;
			var ghostStarts = [];
			for (var y = 0; y < rows; y++) {
				for (var x = 0; x < cols; x++) {
					var cell = map[y][x];
					if (cell === 5) pacmanStart = { x: x, y: y };
					if (cell >= 6 && cell <= 9) ghostStarts[cell - 6] = { x: x, y: y };
				}
			}
			pacman = {
				x: pacmanStart.x,
				y: pacmanStart.y,
				dir: { x: 0, y: 0 },
				next: { x: 0, y: 0 },
				mouth: 0,
				isPacman: true
			};
			ghostHome = { x: ghostStarts[0].x, y: ghostStarts[0].y };
			ghosts = ghostStarts.map(function (start, index) {
				return {
					x: start.x,
					y: start.y,
					color: ghostColors[index],
					dir: index === 0 ? { x: 0, y: 1 } : { x: 0, y: -1 }
				};
			});
		}

		function isWall(x, y) {
			if (y < 0 || y >= rows) return true;
			if (x < 0) x = cols - 1;
			if (x >= cols) x = 0;
			return !map[y] || map[y][x] === 4;
		}

		function moveEntity(entity, dir) {
			entity.x += dir.x;
			entity.y += dir.y;
			if (entity.x < 0) entity.x = cols - 1;
			if (entity.x >= cols) entity.x = 0;
		}

		function canMove(entity, dir) {
			var x = entity.x + dir.x;
			var y = entity.y + dir.y;
			if (y < 0 || y >= rows) return false;
			if (x < 0) x = cols - 1;
			if (x >= cols) x = 0;
			return !isWall(x, y) && !(entity.isPacman && map[y][x] === 0);
		}

		function setDirection(dir) {
			pacman.next = dir;
		}

		function eatDots() {
			for (var i = dots.length - 1; i >= 0; i--) {
				if (dots[i].x === pacman.x && dots[i].y === pacman.y) {
					score += dots[i].power ? 50 : 10;
					if (dots[i].power) {
						vulnerableUntil = Date.now() + powerDuration;
						playSound('power');
					} else {
						playSound('pellet');
					}
					dots.splice(i, 1);
					scoreEl.textContent = String(score);
					return;
				}
			}
		}

		function movePacman() {
			if (canMove(pacman, pacman.next)) pacman.dir = pacman.next;
			if (canMove(pacman, pacman.dir)) {
				moveEntity(pacman, pacman.dir);
				pacman.mouth = (pacman.mouth + 1) % 2;
				return true;
			}
			return false;
		}

		function moveGhost(ghost) {
			if (ghost.justReturned) {
				ghost.justReturned = false;
				return;
			}
			var dirs = [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}];
			var frightened = Date.now() < vulnerableUntil;
			var options = dirs.filter(function (dir) {
				if (frightened) return canMove(ghost, dir);
				return canMove(ghost, dir) && !(dir.x === -ghost.dir.x && dir.y === -ghost.dir.y);
			});
			if (!options.length) options = dirs.filter(function (dir) { return canMove(ghost, dir); });
			if (!options.length) return;
			var chosen = options[0];
			var bestDistance = frightened ? -Infinity : Infinity;
			var bestOptions = [];
			options.forEach(function (dir) {
				var dx = ghost.x + dir.x - pacman.x;
				var dy = ghost.y + dir.y - pacman.y;
				if (dx > cols / 2) dx -= cols;
				if (dx < -cols / 2) dx += cols;
				var distance = dx * dx + dy * dy;
				if ((frightened && distance > bestDistance) || (!frightened && distance < bestDistance)) {
					bestDistance = distance;
					bestOptions = [dir];
				} else if (distance === bestDistance) {
					bestOptions.push(dir);
				}
			});
			chosen = bestOptions[Math.floor(Math.random() * bestOptions.length)];
			ghost.dir = chosen;
			moveEntity(ghost, chosen);
		}

		function loseLife() {
			if (!running || awaitingContinue || lives <= 0) return;
			running = false;
			awaitingContinue = true;
			setLives(lives - 1);
			playSound('death');
			if (lives <= 0) {
				endGame(false, getLivesRemainingMessage());
				return;
			}
			resetPositions();
			vulnerableUntil = 0;
			ghostMoveAccumulator = 0;
			stopMusic();
			overlay.hidden = false;
			overlay.querySelector('h2').textContent = getLivesRemainingMessage();
			startButton.textContent = I.continueGame || 'Beliebige Taste zum Weiterspielen drücken';
			draw();
		}

		function eatGhost(ghost) {
			score += 200;
			scoreEl.textContent = String(score);
			playSound('ghost');
			ghost.x = ghostHome.x;
			ghost.y = ghostHome.y;
			ghost.dir = { x: 0, y: -1 };
			ghost.justReturned = true;
		}

		function resumeAfterDeath() {
			if (!awaitingContinue) return;
			awaitingContinue = false;
			running = true;
			respawnProtectedUntil = Date.now() + 1200;
			lastFrame = 0;
			moveAccumulator = 0;
			overlay.hidden = true;
			startMusic();
			requestAnimationFrame(tick);
		}

		function advanceLevel() {
			running = false;
			stopMusic();
			if (currentLevel >= maxLevels) {
				endGame(true, getLevelSolvedMessage(currentLevel));
				return;
			}
			awaitingLevelContinue = true;
			overlay.hidden = false;
			overlay.querySelector('h2').textContent = getLevelSolvedMessage(currentLevel);
			startButton.textContent = I.nextLevel || 'Nächstes Level';
			draw();
		}

		function resumeAfterLevel() {
			if (!awaitingLevelContinue) return;
			awaitingLevelContinue = false;
			if (!setLevel(currentLevel + 1)) return;
			resetDots();
			resetPositions();
			vulnerableUntil = 0;
			ghostMoveAccumulator = 0;
			moveAccumulator = 0;
			lastFrame = 0;
			running = true;
			overlay.hidden = true;
			startMusic();
			draw();
			requestAnimationFrame(tick);
		}

		function checkCollisions() {
			if (Date.now() < respawnProtectedUntil) return;
			for (var i = ghosts.length - 1; i >= 0; i--) {
				if (ghosts[i].x !== pacman.x || ghosts[i].y !== pacman.y) continue;
				if (Date.now() < vulnerableUntil) {
					eatGhost(ghosts[i]);
				} else {
					loseLife();
					return;
				}
			}
		}

		function draw() {
			board.width = cols * tile;
			board.height = rows * tile;
			updateLifeIconSize();
			boardCtx.fillStyle = '#050505';
			boardCtx.fillRect(0, 0, board.width, board.height);

			for (var y = 0; y < rows; y++) {
				for (var x = 0; x < cols; x++) {
					if (map[y][x] === 4) {
						boardCtx.fillStyle = '#1717a6';
						boardCtx.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
					} else if (map[y][x] === 0) {
						boardCtx.fillStyle = '#ffb8ff';
						boardCtx.fillRect(x * tile + 3, y * tile + 8, tile - 6, 4);
					}
				}
			}

			dots.forEach(function (dot) {
				boardCtx.beginPath();
				boardCtx.fillStyle = dot.power ? '#fff2a8' : '#ffd86b';
				boardCtx.arc(dot.x * tile + tile / 2, dot.y * tile + tile / 2, dot.power ? 5 : 2.5, 0, Math.PI * 2);
				boardCtx.fill();
			});

			ghosts.forEach(function (ghost) {
				var frightened = Date.now() < vulnerableUntil;
				var flashing = frightened && vulnerableUntil - Date.now() < 2000 &&
					Math.floor((vulnerableUntil - Date.now()) / 250) % 2 === 0;
				boardCtx.beginPath();
				boardCtx.fillStyle = frightened ? (flashing ? '#fff' : '#2563eb') : ghost.color;
				boardCtx.arc(ghost.x * tile + tile / 2, ghost.y * tile + 7, 7, Math.PI, 0);
				boardCtx.lineTo(ghost.x * tile + tile - 3, ghost.y * tile + tile - 3);
				boardCtx.lineTo(ghost.x * tile + tile / 2, ghost.y * tile + tile - 7);
				boardCtx.lineTo(ghost.x * tile + 3, ghost.y * tile + tile - 3);
				boardCtx.closePath();
				boardCtx.fill();
				boardCtx.fillStyle = '#fff';
				boardCtx.beginPath();
				boardCtx.arc(ghost.x * tile + 7, ghost.y * tile + 8, 2.5, 0, Math.PI * 2);
				boardCtx.arc(ghost.x * tile + 13, ghost.y * tile + 8, 2.5, 0, Math.PI * 2);
				boardCtx.fill();
			});

			var px = pacman.x * tile + tile / 2;
			var py = pacman.y * tile + tile / 2;
			if (pacmanImage && pacmanImage.complete && pacmanImage.naturalWidth) {
				boardCtx.drawImage(pacmanImage, px - pacmanSize / 2, py - pacmanSize / 2, pacmanSize, pacmanSize);
			} else {
				boardCtx.beginPath();
				boardCtx.fillStyle = '#ffe600';
				var angle = pacman.mouth ? 0.18 : 0.08;
				var rotation = pacman.dir.x < 0 ? Math.PI : pacman.dir.y < 0 ? -Math.PI / 2 : pacman.dir.y > 0 ? Math.PI / 2 : 0;
				boardCtx.moveTo(px, py);
				boardCtx.arc(px, py, 9, rotation + angle, rotation + Math.PI * 2 - angle);
				boardCtx.closePath();
				boardCtx.fill();
			}
		}

		function tick(timestamp) {
			if (!running) return;
			if (!lastFrame) lastFrame = timestamp;
			moveAccumulator += timestamp - lastFrame;
			lastFrame = timestamp;

			if (moveAccumulator >= moveInterval) {
				moveAccumulator = 0;
				var pacmanMoved = movePacman();
				checkCollisions();
				if (!running) return;
				if (pacmanMoved) eatDots();
				ghostMoveAccumulator += ghostSpeedRatios[currentLevel];
				while (ghostMoveAccumulator >= 1) {
					ghosts.forEach(moveGhost);
					ghostMoveAccumulator -= 1;
				}
				checkCollisions();
				if (!running) return;
				if (!dots.length) advanceLevel();
				if (!running) {
					draw();
					return;
				}
			}
			draw();
			requestAnimationFrame(tick);
		}

		function endGame(won, message) {
			running = false;
			awaitingContinue = false;
			awaitingLevelContinue = false;
			stopMusic();
			if (won) playSound('win');
			if (score > best) {
				best = score;
				bestEl.textContent = String(best);
				try { localStorage.setItem('dotziPacmanBest', String(best)); } catch (e) {}
			}
			overlay.hidden = false;
			overlay.querySelector('h2').textContent = message || (won ? (I.gameComplete || 'Du hast alle fünf Level geschafft!') : (I.gameOver || 'Spiel beendet'));
			startButton.textContent = I.restart || 'Noch einmal spielen';
			saveScore();
		}

		function saveScore() {
			if (!window.fetch || score < 1) {
				loadRanking();
				return;
			}
			fetch(config.restUrl, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'X-WP-Nonce': config.nonce || ''
				},
				body: JSON.stringify({ score: score, level: currentLevel, playerName: playerName })
			}).then(function (response) { return response.json(); })
				.then(function (data) {
					renderRanking(data.ranking || []);
				})
				.catch(function () { loadRanking(); });
		}

		function loadRanking() {
			if (!window.fetch || !config.restUrl) return;
			fetch(config.restUrl).then(function (response) { return response.json(); })
				.then(function (rows) { renderRanking(rows); })
				.catch(function () {});
		}

		function renderRanking(rows) {
			rankingList.innerHTML = '';
			rows.slice(0, 10).forEach(function (row) {
				var li = document.createElement('li');
				var entry = document.createElement('span');
				var name = document.createElement('span');
				var points = document.createElement('strong');
				entry.className = 'dotzi-pacman-ranking-entry';
				name.className = 'dotzi-pacman-name';
				points.className = 'dotzi-pacman-points';
				name.textContent = row.name;
				points.textContent = '– ' + row.score + ' (' + (I.level || 'Level') + ' ' + row.level + ')';
				entry.appendChild(name);
				entry.appendChild(points);
				li.appendChild(entry);
				rankingList.appendChild(li);
			});
		}

		function start() {
			if (!resetGame()) return;
			getAudioContext();
			playSound('start');
			running = true;
			lastFrame = 0;
			moveAccumulator = 0;
			overlay.hidden = true;
			draw();
			startMusic();
			requestAnimationFrame(tick);
		}

		startButton.textContent = I.start || 'Spiel starten';
		if (window.ResizeObserver) {
			new window.ResizeObserver(updateLifeIconSize).observe(boardWrap);
		} else {
			window.addEventListener('resize', updateLifeIconSize);
		}
		updateSoundButton();
		musicButton.addEventListener('click', function () {
			musicEnabled = !musicEnabled;
			try {
				localStorage.setItem('dotziPacmanMusic', musicEnabled ? 'on' : 'off');
			} catch (e) {}
			updateSoundButton();
			if (musicEnabled && running) {
				getAudioContext();
				startMusic();
			} else {
				stopMusic();
			}
		});

		soundButton.addEventListener('click', function () {
			soundEnabled = !soundEnabled;
			try {
				localStorage.setItem('dotziPacmanSound', soundEnabled ? 'on' : 'off');
			} catch (e) {}
			updateSoundButton();
			if (soundEnabled) {
				getAudioContext();
				playTone(520, 0.08, 0, 0.04, null, null, soundVolume);
			}
		});

		startButton.addEventListener('click', function () {
			if (awaitingContinue) {
				resumeAfterDeath();
			} else if (awaitingLevelContinue) {
				resumeAfterLevel();
			} else {
				start();
			}
		});

		document.addEventListener('keydown', function (event) {
			var dir = null;
			var key = event.key.toLowerCase();
			if (event.key === 'ArrowUp' || key === 'w') dir = { x: 0, y: -1 };
			if (event.key === 'ArrowDown' || key === 's') dir = { x: 0, y: 1 };
			if (event.key === 'ArrowLeft' || key === 'a') dir = { x: -1, y: 0 };
			if (event.key === 'ArrowRight' || key === 'd') dir = { x: 1, y: 0 };
			if (dir) {
				event.preventDefault();
				setDirection(dir);
			}
			if (awaitingContinue) {
				event.preventDefault();
				resumeAfterDeath();
			} else if (awaitingLevelContinue) {
				event.preventDefault();
				resumeAfterLevel();
			}
		});

		var swipeStart = null;
		boardWrap.addEventListener('pointerdown', function (event) {
			if (event.pointerType === 'mouse') return;
			swipeStart = { x: event.clientX, y: event.clientY };
			if (boardWrap.setPointerCapture) boardWrap.setPointerCapture(event.pointerId);
		});

		boardWrap.addEventListener('pointerup', function (event) {
			if (!swipeStart) return;
			var dx = event.clientX - swipeStart.x;
			var dy = event.clientY - swipeStart.y;
			swipeStart = null;
			if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
			if (Math.abs(dx) > Math.abs(dy)) {
				setDirection({ x: dx > 0 ? 1 : -1, y: 0 });
			} else {
				setDirection({ x: 0, y: dy > 0 ? 1 : -1 });
			}
			if (awaitingContinue) resumeAfterDeath();
		});

		boardWrap.addEventListener('pointercancel', function () {
			swipeStart = null;
		});

		root.querySelectorAll('.dotzi-pacman-mobile-controls button').forEach(function (button) {
			button.addEventListener('click', function () {
				var dir = button.getAttribute('data-dir');
				if (dir === 'up') setDirection({ x: 0, y: -1 });
				if (dir === 'down') setDirection({ x: 0, y: 1 });
				if (dir === 'left') setDirection({ x: -1, y: 0 });
				if (dir === 'right') setDirection({ x: 1, y: 0 });
				if (awaitingContinue) resumeAfterDeath();
			});
		});

		resetGame();
		draw();
		loadRanking();
	});
})();
