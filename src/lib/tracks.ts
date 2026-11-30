/**
 * The background player's playlist. A track with `src` plays real audio (put the
 * file in public/audio/ or use a licensed host's direct URL). A track without `src`
 * stays silent: the player only moves a clock so the controls can be tried.
 *
 * These are the 14 songs on Nujabes' album Modal Soul, in Spotify's order, matching
 * the Music pick at /posts/modal-soul-late-night/. Lengths are the ones Spotify shows.
 * We don't host the audio.
 */
export interface Track {
  title: string;
  artist: string;
  /** Length in seconds; read from the file when `src` is set. */
  length: number;
  src?: string;
}

export const TRACKS: Track[] = [
  { artist: 'Nujabes', title: 'Feather (feat. Cise Starr & Akin from CYNE)', length: 175 },
  { artist: 'Nujabes', title: 'ordinary joe (feat. Terry Callier)', length: 308 },
  { artist: 'Nujabes', title: 'reflection eternal', length: 257 },
  { artist: 'Nujabes', title: 'Luv(sic.) pt3 (feat. Shing02)', length: 336 },
  { artist: 'Nujabes', title: 'Music is mine', length: 260 },
  { artist: 'Nujabes', title: 'Eclipse (feat. Substantial)', length: 214 },
  { artist: 'Nujabes', title: 'The Sign (feat. Pase Rock)', length: 289 },
  { artist: 'Nujabes', title: 'Thank you (feat. Apani B)', length: 249 },
  { artist: 'Nujabes', title: "World's end Rhapsody", length: 341 },
  { artist: 'Nujabes', title: 'Modal Soul (feat. Uyama Hiroto)', length: 281 },
  { artist: 'Nujabes', title: 'flowers', length: 239 },
  { artist: 'Nujabes', title: 'sea of cloud', length: 181 },
  { artist: 'Nujabes', title: 'Light on the land', length: 235 },
  { artist: 'Nujabes', title: 'Horizon', length: 440 },
];
