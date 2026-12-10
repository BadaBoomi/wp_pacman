jQuery(function ($) {
	var $list = $('#dotzi-pacman-icon-list');
	var $add = $('#dotzi-pacman-add-icon');

	$add.on('click', function () {
		if ($list.find('.dotzi-pacman-icon').length >= 10) {
			window.alert('You can upload a maximum of 10 alternative icons.');
			return;
		}

		var frame = wp.media({
			title: 'Choose Pacman icon',
			button: { text: 'Use this icon' },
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
				'<button type="button" class="button dotzi-pacman-remove">Remove</button>'
			);
			$list.append($icon);
		});

		frame.open();
	});

	$list.on('click', '.dotzi-pacman-remove', function () {
		$(this).closest('.dotzi-pacman-icon').remove();
	});
});
