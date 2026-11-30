/**
 * The background player's playlist. A track with `src` plays that file (public/audio/).
 * These two are public domain (CC0 1.0) and are what the player actually plays.
 * The Modal Soul article is a separate post; it is not in this list.
 *
 * Everything Is Okay — OE Beats — CC0 1.0
 * https://archive.org/details/oe-beats-everything-is-okay
 *
 * Cyber Haze — Joseph Sacco, from Faded Memory — CC0 1.0
 * https://archive.org/details/faded-memory-joseph-sacco
 */
export interface Track {
  title: string;
  artist: string;
  /** Length in seconds; read from the file when `src` is set. */
  length: number;
  src?: string;
  /** Short license line shown in the player. */
  credit?: string;
  /** Where the recording came from. */
  source?: string;
}

export const TRACKS: Track[] = [
  {
    artist: 'OE Beats',
    title: 'Everything Is Okay',
    length: 236,
    src: '/audio/everything-is-okay.mp3',
    credit: 'CC0 1.0',
    source: 'https://archive.org/details/oe-beats-everything-is-okay',
  },
  {
    artist: 'Joseph Sacco',
    title: 'Cyber Haze',
    length: 92,
    src: '/audio/cyber-haze.mp3',
    credit: 'CC0 1.0',
    source: 'https://archive.org/details/faded-memory-joseph-sacco',
  },
];
