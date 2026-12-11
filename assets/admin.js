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
					window.alert('Please select a WAV audio file.');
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
		$musicName.text('No custom music selected; the built-in chiptune will be used.');
		$removeMusic.prop('disabled', true);
	});
});
