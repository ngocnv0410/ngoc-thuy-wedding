import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { pipeline } from 'node:stream/promises'

export async function encodeVideo(dir, frames, { width, height, fps, crf }) {
  const encoder = spawn('ffmpeg', [
    '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pixel_format', 'rgb24',
    '-video_size', width + 'x' + height, '-framerate', String(fps), '-i', 'pipe:0',
    '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', String(crf),
    '-g', String(fps * 2), '-movflags', '+faststart', dir + 'dance.mp4',
  ], { stdio: ['pipe', 'ignore', 'inherit'] })
  const [[code]] = await Promise.all([once(encoder, 'close'), pipeline(frames, encoder.stdin)])
  if (code !== 0) throw new Error('Could not encode ' + dir)
}
