<?php
/**
 * Plugin Name: Dotzi Pacman
 * Description: A configurable Pacman game with a Hall of Fame.
 * Version: 1.1.0
 * Author: Dotzi
 * Text Domain: dotzi-pacman
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'DOTZI_PACMAN_VERSION', '1.0.11' );
define( 'DOTZI_PACMAN_OPTION', 'dotzi_pacman_options' );

register_activation_hook( __FILE__, 'dotzi_pacman_activate' );

/**
 * Create the score table.
 */
function dotzi_pacman_activate() {
	global $wpdb;

	$table_name      = $wpdb->prefix . 'pacman_scores';
	$charset_collate = $wpdb->get_charset_collate();

	require_once ABSPATH . 'wp-admin/includes/upgrade.php';

	$sql = "CREATE TABLE $table_name (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		user_id bigint(20) unsigned NOT NULL DEFAULT 0,
		player_name varchar(100) NOT NULL,
		score bigint(20) unsigned NOT NULL DEFAULT 0,
		created_at datetime NOT NULL,
		PRIMARY KEY  (id),
		KEY user_id (user_id),
		KEY score (score)
	) $charset_collate;";

	dbDelta( $sql );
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
		__( 'Pacman Icons', 'dotzi-pacman' ),
		'',
		'dotzi-pacman'
	);

	add_settings_field(
		'alternative_icons',
		__( 'Alternative icons', 'dotzi-pacman' ),
		'dotzi_pacman_icons_field',
		'dotzi-pacman',
		'dotzi_pacman_icons'
	);

	add_settings_section(
		'dotzi_pacman_gameplay',
		__( 'Gameplay', 'dotzi-pacman' ),
		'',
		'dotzi-pacman'
	);

	add_settings_field(
		'initial_speed',
		__( 'Initial speed', 'dotzi-pacman' ),
		'dotzi_pacman_initial_speed_field',
		'dotzi-pacman',
		'dotzi_pacman_gameplay'
	);

	add_settings_field(
		'power_duration',
		__( 'Power-pellet duration', 'dotzi-pacman' ),
		'dotzi_pacman_power_duration_field',
		'dotzi-pacman',
		'dotzi_pacman_gameplay'
	);
}

function dotzi_pacman_sanitize_options( $options ) {
	$options = is_array( $options ) ? $options : array();
	$ids     = isset( $options['alternative_icons'] ) ? (array) $options['alternative_icons'] : array();
	$ids     = array_values( array_unique( array_filter( array_map( 'absint', $ids ) ) ) );

	return array(
		'alternative_icons' => array_slice( $ids, 0, 10 ),
		'initial_speed'     => isset( $options['initial_speed'] ) ? min( 600, max( 100, absint( $options['initial_speed'] ) ) ) : 250,
		'power_duration'    => isset( $options['power_duration'] ) ? min( 30, max( 1, absint( $options['power_duration'] ) ) ) : 6,
	);
}

function dotzi_pacman_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	?>
	<div class="wrap">
		<h1><?php echo esc_html( get_admin_page_title() ); ?></h1>
		<form action="options.php" method="post">
			<?php
			settings_fields( 'dotzi_pacman_settings' );
			do_settings_sections( 'dotzi-pacman' );
			submit_button();
			?>
		</form>
	</div>
	<?php
}

function dotzi_pacman_icons_field() {
	$options = get_option( DOTZI_PACMAN_OPTION, array() );
	$ids     = isset( $options['alternative_icons'] ) ? (array) $options['alternative_icons'] : array();
	?>
	<p><?php esc_html_e( 'Upload up to 10 alternative icons. One is chosen randomly whenever a game starts.', 'dotzi-pacman' ); ?></p>
	<div id="dotzi-pacman-icon-list">
		<?php foreach ( $ids as $id ) : ?>
			<?php $url = wp_get_attachment_image_url( $id, 'thumbnail' ); ?>
			<?php if ( $url ) : ?>
				<div class="dotzi-pacman-icon" data-id="<?php echo esc_attr( $id ); ?>">
					<img src="<?php echo esc_url( $url ); ?>" alt="">
					<input type="hidden" name="<?php echo esc_attr( DOTZI_PACMAN_OPTION ); ?>[alternative_icons][]" value="<?php echo esc_attr( $id ); ?>">
					<button type="button" class="button dotzi-pacman-remove"><?php esc_html_e( 'Remove', 'dotzi-pacman' ); ?></button>
				</div>
			<?php endif; ?>
		<?php endforeach; ?>
	</div>
	<p><button type="button" class="button" id="dotzi-pacman-add-icon"><?php esc_html_e( 'Add icon', 'dotzi-pacman' ); ?></button></p>
	<?php
}

function dotzi_pacman_initial_speed_field() {
	$options = get_option( DOTZI_PACMAN_OPTION, array() );
	$value   = isset( $options['initial_speed'] ) ? absint( $options['initial_speed'] ) : 250;
	?>
	<label>
		<input type="number" min="100" max="600" step="10" name="<?php echo esc_attr( DOTZI_PACMAN_OPTION ); ?>[initial_speed]" value="<?php echo esc_attr( $value ); ?>">
		<?php esc_html_e( 'milliseconds per move (100 = fast, 600 = slow; default: 250)', 'dotzi-pacman' ); ?>
	</label>
	<?php
}

function dotzi_pacman_power_duration_field() {
	$options = get_option( DOTZI_PACMAN_OPTION, array() );
	$value   = isset( $options['power_duration'] ) ? absint( $options['power_duration'] ) : 6;
	?>
	<label>
		<input type="number" min="1" max="30" step="1" name="<?php echo esc_attr( DOTZI_PACMAN_OPTION ); ?>[power_duration]" value="<?php echo esc_attr( $value ); ?>">
		<?php esc_html_e( 'seconds that ghosts are vulnerable after eating a power pellet (1–30; default: 6)', 'dotzi-pacman' ); ?>
	</label>
	<?php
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
			'i18n'     => array(
				'score'      => __( 'Score', 'dotzi-pacman' ),
				'highScore'  => __( 'High score', 'dotzi-pacman' ),
				'start'      => __( 'Start game', 'dotzi-pacman' ),
				'restart'    => __( 'Play again', 'dotzi-pacman' ),
				'ranking'    => __( 'Hall of Fame', 'dotzi-pacman' ),
				'gameOver'   => __( 'Game over', 'dotzi-pacman' ),
				'newHigh'    => __( 'New personal best!', 'dotzi-pacman' ),
				'anonymous'  => __( 'Player', 'dotzi-pacman' ),
				'lives'      => __( 'Lives', 'dotzi-pacman' ),
				'lifeLost'   => __( 'Pac-Man was caught!', 'dotzi-pacman' ),
				'continueGame' => __( 'Press any key to continue', 'dotzi-pacman' ),
				'soundOn'    => __( 'Sound: on', 'dotzi-pacman' ),
				'soundOff'   => __( 'Sound: off', 'dotzi-pacman' ),
				'soundUnavailable' => __( 'Audio is not supported by this browser', 'dotzi-pacman' ),
			),
		)
	);

	return '<div class="dotzi-pacman-game" aria-label="' . esc_attr__( 'Pacman game', 'dotzi-pacman' ) . '"></div>';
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
		return new WP_Error( 'invalid_score', __( 'Invalid score.', 'dotzi-pacman' ), array( 'status' => 400 ) );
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
			'created_at'  => current_time( 'mysql', true ),
		),
		array( '%d', '%s', '%d', '%s' )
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

	// Each authenticated user appears once by their highest score.
	// Anonymous entries also appear once per saved player name.
	$rows = $wpdb->get_results(
		"SELECT player_name, MAX(score) AS score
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
			);
		},
		$rows
	);
}
