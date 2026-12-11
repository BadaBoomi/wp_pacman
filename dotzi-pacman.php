<?php
/**
 * Plugin Name: Dotzi Pacman
 * Description: Ein konfigurierbares Pacman-Spiel mit Ruhmeshalle.
 * Version: 1.1.16
 * Author: Dotzi
 * Text Domain: dotzi-pacman
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'DOTZI_PACMAN_VERSION', '1.1.15' );
define( 'DOTZI_PACMAN_OPTION', 'dotzi_pacman_options' );
define( 'DOTZI_PACMAN_DB_VERSION', '2' );

register_activation_hook( __FILE__, 'dotzi_pacman_activate' );

/**
 * Create or upgrade the score table.
 */
function dotzi_pacman_activate() {
	dotzi_pacman_upgrade_score_table();
}

add_action( 'plugins_loaded', 'dotzi_pacman_maybe_upgrade_score_table', 1 );
function dotzi_pacman_maybe_upgrade_score_table() {
	if ( DOTZI_PACMAN_DB_VERSION !== get_option( 'dotzi_pacman_db_version' ) ) {
		dotzi_pacman_upgrade_score_table();
	}
}

function dotzi_pacman_upgrade_score_table() {
	global $wpdb;

	$table_name      = $wpdb->prefix . 'pacman_scores';
	$charset_collate = $wpdb->get_charset_collate();

	require_once ABSPATH . 'wp-admin/includes/upgrade.php';

	$sql = "CREATE TABLE $table_name (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		user_id bigint(20) unsigned NOT NULL DEFAULT 0,
		player_name varchar(100) NOT NULL,
		score bigint(20) unsigned NOT NULL DEFAULT 0,
		reached_level tinyint(3) unsigned NOT NULL DEFAULT 1,
		created_at datetime NOT NULL,
		PRIMARY KEY  (id),
		KEY user_id (user_id),
		KEY score (score)
	) $charset_collate;";

	dbDelta( $sql );
	update_option( 'dotzi_pacman_db_version', DOTZI_PACMAN_DB_VERSION );
}

add_action( 'plugins_loaded', 'dotzi_pacman_load_textdomain' );
function dotzi_pacman_load_textdomain() {
	load_plugin_textdomain( 'dotzi-pacman', false, dirname( plugin_basename( __FILE__ ) ) . '/languages' );
}

/**
 * Add the admin menu and settings.
 */
add_action( 'admin_menu', 'dotzi_pacman_admin_menu' );
function dotzi_pacman_admin_menu() {
	add_options_page(
		__( 'Dotzi Pacman', 'dotzi-pacman' ),
		__( 'Dotzi Pacman', 'dotzi-pacman' ),
		'manage_options',
		'dotzi-pacman',
		'dotzi_pacman_settings_page'
	);
}

add_action( 'admin_init', 'dotzi_pacman_register_settings' );
function dotzi_pacman_register_settings() {
	register_setting(
		'dotzi_pacman_settings',
		DOTZI_PACMAN_OPTION,
		array(
			'type'              => 'array',
			'sanitize_callback' => 'dotzi_pacman_sanitize_options',
		)
	);

	add_settings_section(
		'dotzi_pacman_icons',
		__( 'Pacman-Symbole', 'dotzi-pacman' ),
		'',
		'dotzi-pacman'
	);

	add_settings_field(
		'alternative_icons',
		__( 'Alternative Symbole', 'dotzi-pacman' ),
		'dotzi_pacman_icons_field',
		'dotzi-pacman',
		'dotzi_pacman_icons'
	);

	add_settings_section(
		'dotzi_pacman_gameplay',
		__( 'Spiel', 'dotzi-pacman' ),
		'',
		'dotzi-pacman'
	);

	add_settings_field(
		'initial_speed',
		__( 'Anfangsgeschwindigkeit', 'dotzi-pacman' ),
		'dotzi_pacman_initial_speed_field',
		'dotzi-pacman',
		'dotzi_pacman_gameplay'
	);

	add_settings_field(
		'power_duration',
		__( 'Dauer der Geister-Verletzbarkeit', 'dotzi-pacman' ),
		'dotzi_pacman_power_duration_field',
		'dotzi-pacman',
		'dotzi_pacman_gameplay'
	);

	add_settings_field(
		'board_width',
		__( 'Anzeigebreite des Spielfelds', 'dotzi-pacman' ),
		'dotzi_pacman_board_width_field',
		'dotzi-pacman',
		'dotzi_pacman_gameplay'
	);

	add_settings_field(
		'background_music',
		__( 'Eigene Hintergrundmusik', 'dotzi-pacman' ),
		'dotzi_pacman_background_music_field',
		'dotzi-pacman',
		'dotzi_pacman_gameplay'
	);

	add_settings_field(
		'sound_volume',
		__( 'Lautstärke der Soundeffekte', 'dotzi-pacman' ),
		'dotzi_pacman_sound_volume_field',
		'dotzi-pacman',
		'dotzi_pacman_gameplay'
	);

	add_settings_field(
		'music_volume',
		__( 'Lautstärke der Hintergrundmusik', 'dotzi-pacman' ),
		'dotzi_pacman_music_volume_field',
		'dotzi-pacman',
		'dotzi_pacman_gameplay'
	);
}

function dotzi_pacman_sanitize_options( $options ) {
	$options = is_array( $options ) ? $options : array();
	$ids     = isset( $options['alternative_icons'] ) ? (array) $options['alternative_icons'] : array();
	$ids     = array_values( array_unique( array_filter( array_map( 'absint', $ids ) ) ) );
	$music_id = isset( $options['background_music'] ) ? absint( $options['background_music'] ) : 0;
	if ( $music_id && ! dotzi_pacman_is_wav_attachment( $music_id ) ) {
		add_settings_error(
			DOTZI_PACMAN_OPTION,
			'invalid_background_music',
			__( 'Die Hintergrundmusik muss eine WAV-Audiodatei sein. Die vorherige Auswahl bleibt erhalten.', 'dotzi-pacman' )
		);
		$previous = get_option( DOTZI_PACMAN_OPTION, array() );
		$music_id = isset( $previous['background_music'] ) ? absint( $previous['background_music'] ) : 0;
	}

	return array(
		'alternative_icons' => array_slice( $ids, 0, 10 ),
		'initial_speed'     => isset( $options['initial_speed'] ) ? min( 600, max( 100, absint( $options['initial_speed'] ) ) ) : 250,
		'power_duration'    => isset( $options['power_duration'] ) ? min( 30, max( 1, absint( $options['power_duration'] ) ) ) : 6,
		'board_width'       => isset( $options['board_width'] ) ? min( 1200, max( 320, absint( $options['board_width'] ) ) ) : 560,
		'background_music'  => $music_id,
		'sound_volume'      => isset( $options['sound_volume'] ) ? min( 100, absint( $options['sound_volume'] ) ) : 80,
		'music_volume'      => isset( $options['music_volume'] ) ? min( 100, absint( $options['music_volume'] ) ) : 25,
	);
}

function dotzi_pacman_is_wav_attachment( $attachment_id ) {
	if ( 'attachment' !== get_post_type( $attachment_id ) ) {
		return false;
	}

	$mime_type = get_post_mime_type( $attachment_id );
	$file_path = get_attached_file( $attachment_id );

	return in_array( $mime_type, array( 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave' ), true )
		&& $file_path
		&& 'wav' === strtolower( pathinfo( $file_path, PATHINFO_EXTENSION ) );
}

function dotzi_pacman_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	?>
	<div class="wrap">
		<h1><?php echo esc_html( get_admin_page_title() ); ?></h1>
		<?php settings_errors( DOTZI_PACMAN_OPTION ); ?>
		<form action="options.php" method="post">
			<?php
			settings_fields( 'dotzi_pacman_settings' );
			do_settings_sections( 'dotzi-pacman' );
			submit_button( __( 'Änderungen speichern', 'dotzi-pacman' ) );
			?>
		</form>
		<hr>
		<h2><?php esc_html_e( 'Ruhmeshalle', 'dotzi-pacman' ); ?></h2>
		<p><?php esc_html_e( 'Alle gespeicherten Einträge der Ruhmeshalle dauerhaft löschen.', 'dotzi-pacman' ); ?></p>
		<form action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" method="post" onsubmit="return window.confirm('<?php echo esc_js( __( 'Alle Einträge der Ruhmeshalle löschen? Dieser Vorgang kann nicht rückgängig gemacht werden.', 'dotzi-pacman' ) ); ?>');">
			<input type="hidden" name="action" value="dotzi_pacman_clear_scores">
			<?php wp_nonce_field( 'dotzi_pacman_clear_scores' ); ?>
			<?php submit_button( __( 'Ruhmeshalle löschen', 'dotzi-pacman' ), 'delete', 'submit', false ); ?>
		</form>
		<?php if ( isset( $_GET['dotzi_pacman_scores_cleared'] ) ) : ?>
			<div class="notice notice-success is-dismissible"><p>
				<?php
				printf(
					/* translators: %d is the number of deleted scores. */
					esc_html__( 'Ruhmeshalle geleert. %d Eintrag/Einträge gelöscht.', 'dotzi-pacman' ),
					isset( $_GET['deleted'] ) ? absint( wp_unslash( $_GET['deleted'] ) ) : 0
				);
				?>
			</p></div>
		<?php endif; ?>
	</div>
	<?php
}

function dotzi_pacman_icons_field() {
	$options = get_option( DOTZI_PACMAN_OPTION, array() );
	$ids     = isset( $options['alternative_icons'] ) ? (array) $options['alternative_icons'] : array();
	?>
	<p><?php esc_html_e( 'Lade bis zu 10 alternative Symbole hoch. Bei jedem Spielstart wird eines zufällig ausgewählt.', 'dotzi-pacman' ); ?></p>
	<div id="dotzi-pacman-icon-list">
		<?php foreach ( $ids as $id ) : ?>
			<?php $url = wp_get_attachment_image_url( $id, 'thumbnail' ); ?>
			<?php if ( $url ) : ?>
				<div class="dotzi-pacman-icon" data-id="<?php echo esc_attr( $id ); ?>">
					<img src="<?php echo esc_url( $url ); ?>" alt="">
					<input type="hidden" name="<?php echo esc_attr( DOTZI_PACMAN_OPTION ); ?>[alternative_icons][]" value="<?php echo esc_attr( $id ); ?>">
					<button type="button" class="button dotzi-pacman-remove"><?php esc_html_e( 'Entfernen', 'dotzi-pacman' ); ?></button>
				</div>
			<?php endif; ?>
		<?php endforeach; ?>
	</div>
	<p><button type="button" class="button" id="dotzi-pacman-add-icon"><?php esc_html_e( 'Symbol hinzufügen', 'dotzi-pacman' ); ?></button></p>
	<?php
}

function dotzi_pacman_initial_speed_field() {
	$options = get_option( DOTZI_PACMAN_OPTION, array() );
	$value   = isset( $options['initial_speed'] ) ? absint( $options['initial_speed'] ) : 250;
	?>
	<label>
		<input type="number" min="100" max="600" step="10" name="<?php echo esc_attr( DOTZI_PACMAN_OPTION ); ?>[initial_speed]" value="<?php echo esc_attr( $value ); ?>">
		<?php esc_html_e( 'Millisekunden pro Zug (100 = schnell, 600 = langsam; Standard: 250)', 'dotzi-pacman' ); ?>
	</label>
	<?php
}

function dotzi_pacman_power_duration_field() {
	$options = get_option( DOTZI_PACMAN_OPTION, array() );
	$value   = isset( $options['power_duration'] ) ? absint( $options['power_duration'] ) : 6;
	?>
	<label>
		<input type="number" min="1" max="30" step="1" name="<?php echo esc_attr( DOTZI_PACMAN_OPTION ); ?>[power_duration]" value="<?php echo esc_attr( $value ); ?>">
		<?php esc_html_e( 'Sekunden, in denen Geister nach einem Kraftpunkt verwundbar sind (1–30; Standard: 6)', 'dotzi-pacman' ); ?>
	</label>
	<?php
}

function dotzi_pacman_board_width_field() {
	$options = get_option( DOTZI_PACMAN_OPTION, array() );
	$value   = isset( $options['board_width'] ) ? min( 1200, max( 320, absint( $options['board_width'] ) ) ) : 560;
	?>
	<label>
		<input type="number" min="320" max="1200" step="10" name="<?php echo esc_attr( DOTZI_PACMAN_OPTION ); ?>[board_width]" value="<?php echo esc_attr( $value ); ?>">
		<?php esc_html_e( 'Pixel (320–1200; Standard: 560). Das Spiel wird für kleinere Bildschirme passend verkleinert.', 'dotzi-pacman' ); ?>
	</label>
	<?php
}

function dotzi_pacman_background_music_field() {
	$options  = get_option( DOTZI_PACMAN_OPTION, array() );
	$music_id = isset( $options['background_music'] ) ? absint( $options['background_music'] ) : 0;
	$file_name = $music_id && dotzi_pacman_is_wav_attachment( $music_id )
		? wp_basename( get_attached_file( $music_id ) )
		: '';
	?>
	<div class="dotzi-pacman-music-setting">
		<input type="hidden" id="dotzi-pacman-background-music" name="<?php echo esc_attr( DOTZI_PACMAN_OPTION ); ?>[background_music]" value="<?php echo esc_attr( $music_id ); ?>">
		<span id="dotzi-pacman-background-music-name"><?php echo esc_html( $file_name ? $file_name : __( 'Keine eigene Musik ausgewählt; die integrierte Chiptune-Musik wird verwendet.', 'dotzi-pacman' ) ); ?></span>
		<button type="button" class="button" id="dotzi-pacman-select-music"><?php esc_html_e( 'WAV-Datei auswählen', 'dotzi-pacman' ); ?></button>
		<button type="button" class="button" id="dotzi-pacman-remove-music" <?php disabled( ! $music_id ); ?>><?php esc_html_e( 'Entfernen', 'dotzi-pacman' ); ?></button>
	</div>
	<p class="description"><?php esc_html_e( 'Wähle eine Audiodatei aus der Mediathek. Es werden nur WAV-Dateien akzeptiert; die ausgewählte Datei ersetzt die integrierte Hintergrundmusik.', 'dotzi-pacman' ); ?></p>
	<?php
}

function dotzi_pacman_sound_volume_field() {
	$options = get_option( DOTZI_PACMAN_OPTION, array() );
	$value   = isset( $options['sound_volume'] ) ? min( 100, absint( $options['sound_volume'] ) ) : 80;
	?>
	<label>
		<input type="number" min="0" max="100" step="5" name="<?php echo esc_attr( DOTZI_PACMAN_OPTION ); ?>[sound_volume]" value="<?php echo esc_attr( $value ); ?>">
		<?php esc_html_e( 'Prozent (0–100; Standard: 80). Soundeffekte sind standardmäßig lauter als die Hintergrundmusik.', 'dotzi-pacman' ); ?>
	</label>
	<?php
}

function dotzi_pacman_music_volume_field() {
	$options = get_option( DOTZI_PACMAN_OPTION, array() );
	$value   = isset( $options['music_volume'] ) ? min( 100, absint( $options['music_volume'] ) ) : 25;
	?>
	<label>
		<input type="number" min="0" max="100" step="5" name="<?php echo esc_attr( DOTZI_PACMAN_OPTION ); ?>[music_volume]" value="<?php echo esc_attr( $value ); ?>">
		<?php esc_html_e( 'Prozent (0–100; Standard: 25)', 'dotzi-pacman' ); ?>
	</label>
	<?php
}

add_action( 'admin_post_dotzi_pacman_clear_scores', 'dotzi_pacman_clear_scores' );
function dotzi_pacman_clear_scores() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'Du darfst die Ruhmeshalle nicht leeren.', 'dotzi-pacman' ), '', array( 'response' => 403 ) );
	}

	check_admin_referer( 'dotzi_pacman_clear_scores' );

	global $wpdb;
	$table_name = esc_sql( $wpdb->prefix . 'pacman_scores' );
	$deleted    = $wpdb->query( "DELETE FROM $table_name" );

	if ( false === $deleted ) {
		error_log( 'Dotzi Pacman konnte die Ruhmeshalle nicht leeren: ' . $wpdb->last_error );
		wp_die( esc_html__( 'Die Ruhmeshalle konnte nicht geleert werden. Prüfe das Fehlerprotokoll der Website.', 'dotzi-pacman' ), '', array( 'response' => 500 ) );
	}

	$redirect = add_query_arg(
		array(
			'page'                          => 'dotzi-pacman',
			'dotzi_pacman_scores_cleared'   => '1',
			'deleted'                       => absint( $deleted ),
		),
		admin_url( 'options-general.php' )
	);

	wp_safe_redirect( $redirect );
	exit;
}

add_action( 'admin_enqueue_scripts', 'dotzi_pacman_admin_assets' );
function dotzi_pacman_admin_assets( $hook ) {
	if ( 'settings_page_dotzi-pacman' !== $hook ) {
		return;
	}
	wp_enqueue_media();
	wp_enqueue_style( 'dotzi-pacman-admin', plugins_url( 'assets/admin.css', __FILE__ ), array(), DOTZI_PACMAN_VERSION );
	wp_enqueue_script( 'dotzi-pacman-admin', plugins_url( 'assets/admin.js', __FILE__ ), array( 'jquery' ), DOTZI_PACMAN_VERSION, true );
}

/**
 * Front-end shortcode.
 */
add_shortcode( 'dotzi_pacman', 'dotzi_pacman_shortcode' );
function dotzi_pacman_shortcode() {
	wp_enqueue_style( 'dotzi-pacman', plugins_url( 'assets/pacman.css', __FILE__ ), array(), DOTZI_PACMAN_VERSION );
	wp_enqueue_script( 'dotzi-pacman', plugins_url( 'assets/pacman.js', __FILE__ ), array(), DOTZI_PACMAN_VERSION, true );

	$options = get_option( DOTZI_PACMAN_OPTION, array() );
	$ids     = isset( $options['alternative_icons'] ) ? (array) $options['alternative_icons'] : array();
	$initial_speed  = isset( $options['initial_speed'] ) ? min( 600, max( 100, absint( $options['initial_speed'] ) ) ) : 250;
	$power_duration = isset( $options['power_duration'] ) ? min( 30, max( 1, absint( $options['power_duration'] ) ) ) : 6;
	$board_width    = isset( $options['board_width'] ) ? min( 1200, max( 320, absint( $options['board_width'] ) ) ) : 560;
	$music_id       = isset( $options['background_music'] ) ? absint( $options['background_music'] ) : 0;
	$background_music = $music_id && dotzi_pacman_is_wav_attachment( $music_id ) ? wp_get_attachment_url( $music_id ) : '';
	$sound_volume   = isset( $options['sound_volume'] ) ? min( 100, absint( $options['sound_volume'] ) ) : 80;
	$music_volume   = isset( $options['music_volume'] ) ? min( 100, absint( $options['music_volume'] ) ) : 25;
	$icons   = array();
	foreach ( $ids as $id ) {
		$url = wp_get_attachment_image_url( $id, 'large' );
		if ( $url ) {
			$icons[] = $url;
		}
	}

	$user_name = '';
	if ( is_user_logged_in() ) {
		$current   = wp_get_current_user();
		$user_name = $current->display_name ? $current->display_name : $current->user_login;
	}

	wp_localize_script(
		'dotzi-pacman',
		'dotziPacman',
		array(
			'restUrl'  => esc_url_raw( rest_url( 'dotzi-pacman/v1/scores' ) ),
			'nonce'    => wp_create_nonce( 'wp_rest' ),
			'icons'    => $icons,
			'userName' => $user_name,
			'initialSpeed' => $initial_speed,
			'powerDuration' => $power_duration,
			'backgroundMusic' => $background_music,
			'soundVolume' => $sound_volume,
			'musicVolume' => $music_volume,
			'i18n'     => array(
				'score'      => __( 'Punkte', 'dotzi-pacman' ),
				'highScore'  => __( 'Rekord', 'dotzi-pacman' ),
				'start'      => __( 'Spiel starten', 'dotzi-pacman' ),
				'restart'    => __( 'Noch einmal spielen', 'dotzi-pacman' ),
				'ranking'    => __( 'Ruhmeshalle', 'dotzi-pacman' ),
				'gameOver'   => __( 'Spiel beendet', 'dotzi-pacman' ),
				'gameComplete' => __( 'Du hast alle fünf Level geschafft!', 'dotzi-pacman' ),
				'level'      => __( 'Level', 'dotzi-pacman' ),
				'lives'      => __( 'Leben', 'dotzi-pacman' ),
				'levelSolved' => __( 'Du hast das Level {level} von {maxLevel} gelöst. Noch {remaining} Level bis zum Sieg!', 'dotzi-pacman' ),
				'livesRemaining' => __( 'Noch {lives} von {maxLives} Leben übrig!', 'dotzi-pacman' ),
				'continueGame' => __( 'Beliebige Taste zum Weiterspielen drücken', 'dotzi-pacman' ),
				'nextLevel'  => __( 'Nächstes Level', 'dotzi-pacman' ),
				'soundOn'    => __( 'Ton: an', 'dotzi-pacman' ),
				'soundOff'   => __( 'Ton: aus', 'dotzi-pacman' ),
				'soundUnavailable' => __( 'Dieser Browser unterstützt keine Audiowiedergabe.', 'dotzi-pacman' ),
				'musicOn'    => __( 'Musik: an', 'dotzi-pacman' ),
				'musicOff'   => __( 'Musik: aus', 'dotzi-pacman' ),
				'game'       => __( 'Pac-Man-Spiel', 'dotzi-pacman' ),
				'controls'   => __( 'Spielsteuerung', 'dotzi-pacman' ),
				'up'         => __( 'Nach oben', 'dotzi-pacman' ),
				'down'       => __( 'Nach unten', 'dotzi-pacman' ),
				'left'       => __( 'Nach links', 'dotzi-pacman' ),
				'right'      => __( 'Nach rechts', 'dotzi-pacman' ),
			),
		)
	);

	return '<div class="dotzi-pacman-game" style="--dotzi-pacman-board-width:' . esc_attr( $board_width ) . 'px" aria-label="' . esc_attr__( 'Pac-Man-Spiel', 'dotzi-pacman' ) . '"></div>';
}

/**
 * REST endpoint for score submission and rankings.
 */
add_action( 'rest_api_init', 'dotzi_pacman_register_rest_routes' );
function dotzi_pacman_register_rest_routes() {
	register_rest_route(
		'dotzi-pacman/v1',
		'/scores',
		array(
			array(
				'methods'             => 'GET',
				'callback'            => 'dotzi_pacman_get_scores',
				'permission_callback' => '__return_true',
			),
			array(
				'methods'             => 'POST',
				'callback'            => 'dotzi_pacman_save_score',
				'permission_callback' => '__return_true',
			),
		)
	);
}

function dotzi_pacman_save_score( WP_REST_Request $request ) {
	global $wpdb;

	$score = absint( $request->get_param( 'score' ) );
	if ( $score < 1 || $score > 999999999 ) {
		return new WP_Error( 'invalid_score', __( 'Ungültiger Punktestand.', 'dotzi-pacman' ), array( 'status' => 400 ) );
	}
	$level = absint( $request->get_param( 'level' ) );
	if ( 0 === $level ) {
		$level = 1;
	}
	if ( $level > 5 ) {
		return new WP_Error( 'invalid_level', __( 'Ungültiges Level.', 'dotzi-pacman' ), array( 'status' => 400 ) );
	}

	$user_id = get_current_user_id();
	if ( $user_id ) {
		$user        = wp_get_current_user();
		$player_name = $user->display_name ? $user->display_name : $user->user_login;
	} else {
		$player_name = sanitize_text_field( (string) $request->get_param( 'playerName' ) );
		if ( '' === $player_name ) {
			$player_name = 'Player-' . wp_generate_password( 5, false, false );
		}
		$player_name = substr( $player_name, 0, 100 );
	}

	$table = $wpdb->prefix . 'pacman_scores';
	$wpdb->insert(
		$table,
		array(
			'user_id'     => $user_id,
			'player_name' => $player_name,
			'score'       => $score,
			'reached_level' => $level,
			'created_at'  => current_time( 'mysql', true ),
		),
		array( '%d', '%s', '%d', '%d', '%s' )
	);

	return rest_ensure_response(
		array(
			'ok'      => true,
			'ranking' => dotzi_pacman_get_ranking_rows(),
		)
	);
}

function dotzi_pacman_get_scores() {
	return rest_ensure_response( dotzi_pacman_get_ranking_rows() );
}

function dotzi_pacman_get_ranking_rows() {
	global $wpdb;

	$table = esc_sql( $wpdb->prefix . 'pacman_scores' );

	// Each authenticated user or anonymous player appears once, with their best score and highest reached level.
	$rows = $wpdb->get_results(
		"SELECT player_name, MAX(score) AS score, MAX(reached_level) AS reached_level
		 FROM $table
		 GROUP BY player_name
		 ORDER BY score DESC, player_name ASC
		 LIMIT 10",
		ARRAY_A
	);

	if ( ! is_array( $rows ) ) {
		return array();
	}

	return array_map(
		static function ( $row ) {
			return array(
				'name'  => $row['player_name'],
				'score' => (int) $row['score'],
				'level' => (int) $row['reached_level'],
			);
		},
		$rows
	);
}
