(function () {
	'use strict';

	var config = window.dotziPacman || {};
	var I = config.i18n || {};

	var map = [
		'#####################',
		'#.........#.........#',
		'#.###.###.#.###.###.#',
		'#o###.###.#.###.###o#',
		'#...................#',
		'#.###.#.#####.#.###.#',
		'#.....#...#...#.....#',
		'#####.### # ###.#####',
		'#####.#       #.#####',
		'#####.# #. .# #.#####',
		'     .  #   #  .     ',
		'#####.# ##### #.#####',
		'#####.#       #.#####',
		'#####.# ##### #.#####',
		'#.........#.........#',
		'#.###.###.#.###.###.#',
		'#o..#..... .....#..o#',
		'###.#.#.#####.#.#.###',
		'#.....#.......#.....#',
		'#.######## ########.#',
		'#...................#',
		'#####################',
		'#####################'
	];

	function randomName() {
		var adjectives = ['Swift', 'Lucky', 'Tiny', 'Happy', 'Cosmic', 'Wild', 'Bright'];
		var nouns = ['Dot', 'Ghost', 'Pixel', 'Wally', 'Ninja', 'Runner', 'Arcade'];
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
		var cols = 21;
		var rows = 23;
		var tile = 20;
		var moveInterval = Math.max(100, Math.min(600, parseInt(config.initialSpeed, 10) || 250));
		var powerDuration = Math.max(1, Math.min(30, parseInt(config.powerDuration, 10) || 6)) * 1000;
		var initialLives = 3;

		root.innerHTML =
			'<div class="dotzi-pacman-layout">' +
				'<div>' +
					'<div class="dotzi-pacman-life-bar" role="img"></div>' +
					'<div class="dotzi-pacman-board-wrap"><canvas class="dotzi-pacman-board"></canvas>' +
						'<div class="dotzi-pacman-overlay"><h2>' + escapeHtml(I.start || 'Start game') + '</h2>' +
						'<button type="button" class="dotzi-pacman-button"></button></div></div>' +
					'<div class="dotzi-pacman-audio-controls"><button type="button" class="dotzi-pacman-sound-toggle"></button></div>' +
					'<div class="dotzi-pacman-mobile-controls" aria-label="Game controls">' +
						'<button type="button" data-dir="up" aria-label="Up">&#8593;</button>' +
						'<button type="button" data-dir="left" aria-label="Left">&#8592;</button>' +
						'<button type="button" data-dir="down" aria-label="Down">&#8595;</button>' +
						'<button type="button" data-dir="right" aria-label="Right">&#8594;</button>' +
					'</div>' +
				'</div>' +
				'<aside class="dotzi-pacman-sidebar">' +
					'<div class="dotzi-pacman-stats"><span>' + escapeHtml(I.score || 'Score') + ': <b class="dotzi-pacman-score">0</b></span>' +
						'<span>' + escapeHtml(I.highScore || 'High score') + ': <b class="dotzi-pacman-best">0</b></span></div>' +
					'<div class="dotzi-pacman-ranking"><h3>' + escapeHtml(I.ranking || 'Hall of Fame') + '</h3><ol></ol></div>' +
				'</aside>' +
			'</div>';

		var board = root.querySelector('.dotzi-pacman-board');
		var boardCtx = board.getContext('2d');
		var boardWrap = root.querySelector('.dotzi-pacman-board-wrap');
		var overlay = root.querySelector('.dotzi-pacman-overlay');
		var startButton = root.querySelector('.dotzi-pacman-button');
		var soundButton = root.querySelector('.dotzi-pacman-sound-toggle');
		var scoreEl = root.querySelector('.dotzi-pacman-score');
		var lifeBar = root.querySelector('.dotzi-pacman-life-bar');
		var bestEl = root.querySelector('.dotzi-pacman-best');
		var rankingList = root.querySelector('.dotzi-pacman-ranking ol');

		var dots = [];
		var pacman;
		var ghosts;
		var score = 0;
		var lives = initialLives;
		var awaitingContinue = false;
		var best = 0;
		var running = false;
		var pacmanImage = null;
		var playerName = config.userName || randomName();
		var lastFrame = 0;
		var moveAccumulator = 0;
		var vulnerableUntil = 0;
		var ghostMoveCounter = 0;
		var respawnProtectedUntil = 0;
		var AudioContextClass = window.AudioContext || window.webkitAudioContext;
		var audioContext = null;
		var soundEnabled = true;
		var wakaIndex = 0;
		var lastPelletSoundAt = 0;

		try {
			soundEnabled = localStorage.getItem('dotziPacmanSound') !== 'off';
		} catch (e) {}

		function updateSoundButton() {
			soundButton.textContent = soundEnabled ? (I.soundOn || 'Sound: on') : (I.soundOff || 'Sound: off');
			soundButton.setAttribute('aria-pressed', soundEnabled ? 'true' : 'false');
			if (!AudioContextClass) {
				soundButton.disabled = true;
				soundButton.title = I.soundUnavailable || 'Audio is not supported by this browser';
			}
		}

		function getAudioContext() {
			if (!soundEnabled || !AudioContextClass) return null;
			if (!audioContext) audioContext = new AudioContextClass();
			if (audioContext.state === 'suspended') audioContext.resume();
			return audioContext;
		}

		function playTone(frequency, duration, offset, volume, endFrequency) {
			var context = getAudioContext();
			if (!context) return;

			var oscillator = context.createOscillator();
			var gain = context.createGain();
			var startAt = context.currentTime + (offset || 0);
			var endAt = startAt + duration;

			oscillator.type = 'square';
			oscillator.frequency.setValueAtTime(frequency, startAt);
			if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, endAt);
			gain.gain.setValueAtTime(volume, startAt);
			gain.gain.exponentialRampToValueAtTime(0.001, endAt);
			oscillator.connect(gain);
			gain.connect(context.destination);
			oscillator.start(startAt);
			oscillator.stop(endAt);
		}

		function playSound(name) {
			if (!soundEnabled) return;
			if (!getAudioContext()) return;

			if (name === 'pellet') {
				var now = Date.now();
				if (now - lastPelletSoundAt < 90) return;
				lastPelletSoundAt = now;
				playTone(wakaIndex++ % 2 ? 300 : 390, 0.07, 0, 0.035);
			} else if (name === 'power') {
				playTone(260, 0.12, 0, 0.05, 520);
				playTone(390, 0.12, 0.1, 0.05, 780);
				playTone(520, 0.16, 0.2, 0.05, 1040);
			} else if (name === 'ghost') {
				playTone(520, 0.09, 0, 0.045);
				playTone(780, 0.09, 0.07, 0.045);
				playTone(1040, 0.13, 0.14, 0.045);
			} else if (name === 'death') {
				playTone(520, 0.18, 0, 0.05, 390);
				playTone(390, 0.18, 0.16, 0.05, 260);
				playTone(260, 0.25, 0.32, 0.05, 130);
			} else if (name === 'win') {
				playTone(520, 0.12, 0, 0.045);
				playTone(660, 0.12, 0.1, 0.045);
				playTone(780, 0.2, 0.2, 0.045);
			} else if (name === 'start') {
				playTone(440, 0.08, 0, 0.035);
			}
		}

		try {
			best = parseInt(localStorage.getItem('dotziPacmanBest') || '0', 10);
		} catch (e) {}
		bestEl.textContent = String(best);

		function escapeHtml(value) {
			var div = document.createElement('div');
			div.textContent = String(value);
			return div.innerHTML;
		}

		function resetDots() {
			dots = [];
			for (var y = 0; y < rows; y++) {
				for (var x = 0; x < cols; x++) {
					if (map[y] && map[y][x] === '.') dots.push({ x: x, y: y, power: false });
					if (map[y] && map[y][x] === 'o') dots.push({ x: x, y: y, power: true });
				}
			}
		}

		function resetGame() {
			resetDots();
			resetPositions();
			score = 0;
			scoreEl.textContent = '0';
			lives = initialLives;
			awaitingContinue = false;
			vulnerableUntil = 0;
			ghostMoveCounter = 0;
			respawnProtectedUntil = 0;
			pacmanImage = null;
			if (config.icons && config.icons.length) {
				var url = config.icons[Math.floor(Math.random() * config.icons.length)];
				pacmanImage = new Image();
				pacmanImage.src = url;
			}
			renderLives();
		}

		function renderLives() {
			lifeBar.innerHTML = '';
			lifeBar.setAttribute('aria-label', (I.lives || 'Lives') + ': ' + lives);
			for (var i = 0; i < lives; i++) {
				var icon = document.createElement('span');
				icon.className = 'dotzi-pacman-life-icon';
				icon.setAttribute('aria-hidden', 'true');
				if (pacmanImage && pacmanImage.src) {
					icon.classList.add('dotzi-pacman-life-icon-custom');
					var image = document.createElement('img');
					image.src = pacmanImage.src;
					image.alt = '';
					icon.appendChild(image);
				}
				lifeBar.appendChild(icon);
			}
		}

		function resetPositions() {
			pacman = { x: 9, y: 14, dir: { x: 0, y: 0 }, next: { x: 0, y: 0 }, mouth: 0 };
			ghosts = [
				{ x: 10, y: 10, color: '#ef4444', dir: { x: -1, y: 0 } },
				{ x: 9, y: 10, color: '#22d3ee', dir: { x: 1, y: 0 } },
				{ x: 11, y: 10, color: '#f472b6', dir: { x: 0, y: -1 } }
			];
		}

		function isWall(x, y) {
			if (y < 0 || y >= rows) return true;
			if (x < 0) x = cols - 1;
			if (x >= cols) x = 0;
			return !map[y] || map[y][x] === '#';
		}

		function moveEntity(entity, dir) {
			entity.x += dir.x;
			entity.y += dir.y;
			if (entity.x < 0) entity.x = cols - 1;
			if (entity.x >= cols) entity.x = 0;
		}

		function canMove(entity, dir) {
			return !isWall(entity.x + dir.x, entity.y + dir.y);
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
				eatDots();
			}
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
			lives -= 1;
			renderLives();
			playSound('death');
			if (lives <= 0) {
				endGame();
				return;
			}
			resetPositions();
			vulnerableUntil = 0;
			ghostMoveCounter = 0;
			awaitingContinue = true;
			running = false;
			overlay.hidden = false;
			overlay.querySelector('h2').textContent = I.lifeLost || 'Pac-Man was caught!';
			startButton.textContent = I.continueGame || 'Press any key to continue';
			draw();
		}

		function eatGhost(ghost) {
			score += 200;
			scoreEl.textContent = String(score);
			playSound('ghost');
			ghost.x = 10;
			ghost.y = 10;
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
			boardCtx.fillStyle = '#050505';
			boardCtx.fillRect(0, 0, board.width, board.height);

			for (var y = 0; y < rows; y++) {
				for (var x = 0; x < cols; x++) {
					if (map[y] && map[y][x] === '#') {
						boardCtx.fillStyle = '#1717a6';
						boardCtx.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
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
				boardCtx.drawImage(pacmanImage, px - 9, py - 9, 18, 18);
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
				movePacman();
				checkCollisions();
				if (!running) return;
				ghostMoveCounter += 1;
				if (ghostMoveCounter % 2 === 0) {
					ghosts.forEach(moveGhost);
				}
				checkCollisions();
				if (!running) return;
				if (!dots.length) endGame(true);
			}
			draw();
			requestAnimationFrame(tick);
		}

		function endGame(won) {
			running = false;
			if (won) playSound('win');
			if (score > best) {
				best = score;
				bestEl.textContent = String(best);
				try { localStorage.setItem('dotziPacmanBest', String(best)); } catch (e) {}
			}
			overlay.hidden = false;
			overlay.querySelector('h2').textContent = won ? (I.newHigh || 'New personal best!') : (I.gameOver || 'Game over');
			startButton.textContent = I.restart || 'Play again';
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
				body: JSON.stringify({ score: score, playerName: playerName })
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
				var name = document.createElement('span');
				var points = document.createElement('strong');
				name.className = 'dotzi-pacman-name';
				name.textContent = row.name;
				points.textContent = ' - ' + row.score;
				li.appendChild(name);
				li.appendChild(points);
				rankingList.appendChild(li);
			});
		}

		function start() {
			resetGame();
			getAudioContext();
			playSound('start');
			running = true;
			lastFrame = 0;
			moveAccumulator = 0;
			overlay.hidden = true;
			draw();
			requestAnimationFrame(tick);
		}

		startButton.textContent = I.start || 'Start game';
		updateSoundButton();
		soundButton.addEventListener('click', function () {
			soundEnabled = !soundEnabled;
			try {
				localStorage.setItem('dotziPacmanSound', soundEnabled ? 'on' : 'off');
			} catch (e) {}
			updateSoundButton();
			if (soundEnabled) {
				getAudioContext();
				playTone(520, 0.08, 0, 0.04);
			}
		});

		startButton.addEventListener('click', function () {
			if (awaitingContinue) {
				resumeAfterDeath();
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
