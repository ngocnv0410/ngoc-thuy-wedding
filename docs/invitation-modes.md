# Invitation modes

The mode selector has been removed from both the opening and the floating controls.
The default invitation uses the configured Forever in Love recording and welcome gesture.
Existing `?music=bangbangbang` and `?music=bad` links still select their soundtrack and cover
choreography. Old `?music=youtube` links use the default. Later chapters retain their own gestures.
Sharing preserves these legacy soundtrack parameters without forwarding guest parameters or chapters.

The floating **Nhạc** button opens the music player; its adjacent toggle enables or pauses audio.
Music has `preload="none"`; native controls mount when the player opens. Selecting “Mở kèm nhạc”
requests metadata only. Actual playback starts in the guest's click handler, including on iPhone.

## Optional online MP3 sources

The opening retains its CSS perspective doors and character gestures. The illustrated cover
loads sprites for the selected dance and follows the audio clock during playback.

Set these build variables (locally in `.env.local`, or as GitHub Actions
repository variables for the Pages workflow):

- `VITE_MUSIC_ORIGINAL_URL`: a direct HTTPS URL for the Forever in Love recording.
- `VITE_MUSIC_BAD_URL`: a direct HTTPS URL for the BAD recording.
- `VITE_MUSIC_BANGBANGBANG_URL`: a direct HTTPS URL for the BANG BANG BANG recording.

Use stable MP3 URLs that allow browser playback and seeking (range requests).
YouTube watch pages and music-service HTML pages are not MP3 URLs. No external
host is configured by default. Empty or invalid settings use the existing local
recordings. Runtime playback errors remain visible in the music panel for retry.

The unused Canon in D and removed Nhạc cưới MP3 files are deleted from the
current tree and deployment, saving 6,331,480 bytes (~6.04 MiB). The active
local files remain available until stable online recordings are supplied and
verified. Deleting current files does not rewrite Git history.
