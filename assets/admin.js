jQuery(function ($) {
	var $list = $('#dotzi-pacman-icon-list');
	var $add = $('#dotzi-pacman-add-icon');

	$add.on('click', function () {
		if ($list.find('.dotzi-pacman-icon').length >= 10) {
			window.alert('Du kannst höchstens 10 alternative Symbole hochladen.');
			return;
		}

		var frame = wp.media({
			title: 'Pacman-Symbol auswählen',
			button: { text: 'Dieses Symbol verwenden' },
			multiple: false
		});

		frame.on('select', function () {
			var attachment = frame.state().get('selection').first().toJSON();
			var url = attachment.sizes && attachment.sizes.thumbnail
				? attachment.sizes.thumbnail.url
				: attachment.url;
			var $icon = $('<div class="dotzi-pacman-icon"></div>');

			$icon.attr('data-id', attachment.id);
			$icon.append('<img alt="">');
			$icon.find('img').attr('src', url);
			$icon.append(
				'<input type="hidden" name="dotzi_pacman_options[alternative_icons][]"' +
				' value="' + String(attachment.id).replace(/[^0-9]/g, '') + '">' +
				'<button type="button" class="button dotzi-pacman-remove">Entfernen</button>'
			);
			$list.append($icon);
		});

		frame.open();
	});

	$list.on('click', '.dotzi-pacman-remove', function () {
		$(this).closest('.dotzi-pacman-icon').remove();
	});

	var $musicId = $('#dotzi-pacman-background-music');
	var $musicName = $('#dotzi-pacman-background-music-name');
	var $removeMusic = $('#dotzi-pacman-remove-music');
	var musicFrame;

	$('#dotzi-pacman-select-music').on('click', function () {
		if (!musicFrame) {
			musicFrame = wp.media({
				title: 'WAV-Hintergrundmusik auswählen',
				button: { text: 'Diese WAV-Datei verwenden' },
				library: { type: 'audio' },
				multiple: false
			});

			musicFrame.on('select', function () {
				var attachment = musicFrame.state().get('selection').first().toJSON();
				var filename = attachment.filename || attachment.url.split('/').pop().split('?')[0];
				var isWavMime = ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave'].indexOf(attachment.mime) !== -1;

				if (!isWavMime || !/\.wav$/i.test(filename)) {
					window.alert('Bitte wähle eine WAV-Audiodatei aus.');
					return;
				}

				$musicId.val(String(attachment.id).replace(/[^0-9]/g, ''));
				$musicName.text(filename);
				$removeMusic.prop('disabled', false);
			});
		}

		musicFrame.open();
	});

	$removeMusic.on('click', function () {
		$musicId.val('0');
		$musicName.text('Keine eigene Musik ausgewählt; die integrierte Chiptune-Musik wird verwendet.');
		$removeMusic.prop('disabled', true);
	});

	function validateLevelText(text) {
		var lines = text.replace(/^\uFEFF/, '').trim().split(/\r\n|\r|\n/);
		if (lines.length !== 21) return { error: 'Die Datei muss genau 21 Zeilen enthalten.' };

		var map = [];
		var counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
		for (var y = 0; y < lines.length; y++) {
			var tokens = lines[y].trim().split(/\s+/);
			if (tokens.length !== 21) return { error: 'Jede Zeile muss genau 21 Zahlen enthalten.' };
			var row = [];
			for (var x = 0; x < tokens.length; x++) {
				if (!/^[0-9]$/.test(tokens[x])) return { error: 'Erlaubt sind nur Zahlen von 0 bis 9.' };
				var value = parseInt(tokens[x], 10);
				row.push(value);
				counts[value] += 1;
			}
			map.push(row);
		}

		if (counts[5] !== 1 || counts[6] !== 1 || counts[7] !== 1 || counts[8] !== 1 || counts[9] !== 1 ||
			counts[0] < 1 || counts[2] + counts[3] < 1) {
			return { error: 'Benötigt werden genau ein Pac-Man-Start (5), je ein Geisterstart (6–9), mindestens eine Geistertür (0) und mindestens ein Punkt (2 oder 3).' };
		}

		var start = null;
		for (var sy = 0; sy < 21; sy++) {
			for (var sx = 0; sx < 21; sx++) {
				if (map[sy][sx] === 5) start = { x: sx, y: sy };
			}
		}
		var queue = [start];
		var visited = {};
		visited[start.y + ':' + start.x] = true;
		for (var i = 0; i < queue.length; i++) {
			var current = queue[i];
			var directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
			for (var d = 0; d < directions.length; d++) {
				var nextX = current.x + directions[d][0];
				var nextY = current.y + directions[d][1];
				if (nextX < 0) nextX = 20;
				if (nextX >= 21) nextX = 0;
				if (nextY < 0 || nextY >= 21 || map[nextY][nextX] === 4 || map[nextY][nextX] === 0) continue;
				var key = nextY + ':' + nextX;
				if (!visited[key]) {
					visited[key] = true;
					queue.push({ x: nextX, y: nextY });
				}
			}
		}
		for (var rowIndex = 0; rowIndex < 21; rowIndex++) {
			for (var colIndex = 0; colIndex < 21; colIndex++) {
				var cell = map[rowIndex][colIndex];
				if ((cell === 2 || cell === 3) && !visited[rowIndex + ':' + colIndex]) {
					return { error: 'Alle Punkte müssen vom Pac-Man-Start aus erreichbar sein.' };
				}
			}
		}

		return { text: map.map(function (cells) { return cells.join(' '); }).join('\n') };
	}

	$('.dotzi-pacman-level-file').on('change', function () {
		var input = this;
		var file = input.files && input.files[0];
		if (!file) return;
		var $row = $(input).closest('.dotzi-pacman-level-map');
		if (!/\.txt$/i.test(file.name)) {
			window.alert('Bitte wähle eine TXT-Datei aus.');
			input.value = '';
			return;
		}
		if (file.size > 16384) {
			window.alert('Die Leveldatei darf höchstens 16 KB groß sein.');
			input.value = '';
			return;
		}
		var reader = new FileReader();
		reader.onload = function () {
			var result = validateLevelText(String(reader.result || ''));
			if (result.error) {
				window.alert(result.error);
				input.value = '';
				return;
			}
			$row.find('.dotzi-pacman-level-content').val(result.text);
			$row.find('.dotzi-pacman-level-status').text('Datei ausgewählt: ' + file.name + ' (wird beim Speichern übernommen).');
			$row.find('.dotzi-pacman-level-remove').prop('disabled', false);
			input.value = '';
		};
		reader.onerror = function () {
			window.alert('Die Leveldatei konnte nicht gelesen werden.');
			input.value = '';
		};
		reader.readAsText(file);
	});

	$('.dotzi-pacman-level-remove').on('click', function () {
		var $row = $(this).closest('.dotzi-pacman-level-map');
		$row.find('.dotzi-pacman-level-content').val('');
		$row.find('.dotzi-pacman-level-file').val('');
		$row.find('.dotzi-pacman-level-status').text('Standardkarte wird verwendet.');
		$(this).prop('disabled', true);
	});
});
