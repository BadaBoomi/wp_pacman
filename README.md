# DOTZI PACMAN
Wordpress plugin to provide the traditional pacman game.
Features: configurable pacman icon. Besides the classical pacman icon, user may upload up to 10 alternative icons. When starting new game a random icon from these is choosen.
Hall of Fame: for authenticated users their highest score is shown in a ranking. Unauthenticated users will get a random user-name assigned.

## Installation

1. Copy this folder to `wp-content/plugins/wp_pacman`.
2. Activate **Dotzi Pacman** in the WordPress Plugins screen.
3. Open **Settings > Dotzi Pacman** to upload alternative Pacman icons.
4. Place the game on a page or post with:

   `[dotzi_pacman]`

Use the arrow keys or WASD to move. Swipe across the board on touchscreens; touch controls are also available on small screens. Original synthesized arcade-style sound effects and an original retro chiptune soundtrack play during the game. Use the **Sound: on/off** and **Music: on/off** buttons to control them independently; both preferences are saved in the browser.

The game has five levels with slightly different mazes. The current level is shown beside the score; clearing a maze advances to the next level, and completing level five ends the game. Pac-Man gets slightly faster with each level while the ghosts steadily close the speed gap; on level five they move slightly faster than Pac-Man. Scores and the highest level reached are stored in the WordPress database. Authenticated players are ranked by their WordPress display name; anonymous players receive a name stored in their browser.

Under **Settings > Dotzi Pacman > Gameplay**, configure the initial move interval (100–600 ms per move; higher values are slower) and how long ghosts flee and can be eaten after a power pellet (1–30 seconds).
The same section lets you set the playfield display width (320–1200 px; responsive on smaller screens), choose an optional WAV file from the WordPress media library to replace the built-in chiptune soundtrack, and independently set sound-effects and background-music volume (0–100%; defaults: 80% and 25%). Remove the selected music file to return to the built-in music. Under **Settings > Dotzi Pacman**, administrators can also permanently clear all Hall of Fame scores.

Each game starts with three lives, shown above the maze at the same responsive display size as Pac-Man in the game. After losing a life, the game displays a message and waits for a key press before continuing. When Pac-Man eats a power pellet, touching a vulnerable ghost sends it back to the ghost chamber and awards 200 points. The maze is laid out without walkable dead ends.
