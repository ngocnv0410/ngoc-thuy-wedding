import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { DanceId } from '../../content/types'
import { music } from '../../lib/music'
import { DanceStage } from './DanceStage'
import styles from './DancePlayer.module.css'

declare const __DANCE_VERSIONS__: Record<DanceId, string>
const names: Record<DanceId, string> = { 'bang-bang-bang': 'Bang Bang Bang', 'ateez-bad': 'Bad' }

/** The original audio remains the master clock, including native seeks and online overrides. */
export function DancePlayer({ dance }: { dance: DanceId }) {
  const state = useSyncExternalStore(music.subscribe, music.getSnapshot)
  const video = useRef<HTMLVideoElement>(null)
  const [fallback, setFallback] = useState(false)
  const [ready, setReady] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const base = import.meta.env.BASE_URL + 'dance/' + dance + '/'
  const version = '?v=' + __DANCE_VERSIONS__[dance]

  useEffect(() => {
    const clip = video.current
    if (!clip || fallback) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    const controller = new AbortController()
    const { signal } = controller
    let requested = false
    let url: string | undefined
    let attempt = 0
    clip.muted = true

    const sync = () => {
      if (signal.aborted) return
      const { wanted, playing, loading } = music.getSnapshot()
      const active = visible && !document.hidden && !reduced.matches
      const run = active && wanted && playing && !loading
      if (!run && !clip.paused) {
        ++attempt
        clip.pause()
      }
      if (!active) {
        setWaiting(false)
        return
      }

      // A high-latency range request on every seek can keep WebKit permanently behind
      // the audio. Buffer the small compressed clip once; all subsequent seeks stay local.
      if (!url) {
        if (!wanted && !music.currentTime) return
        setWaiting(true)
        if (requested) return
        requested = true
        fetch(base + 'dance.mp4' + version, { signal })
          .then(response => {
            if (!response.ok) throw new Error('Dance video unavailable')
            return response.blob()
          })
          .then(blob => {
            if (signal.aborted) return
            url = URL.createObjectURL(blob)
            clip.preload = 'auto'
            clip.src = url
            sync()
          })
          .catch(() => { if (!signal.aborted) setFallback(true) })
        return
      }
      if (!run && music.advancing) return // Avoid repeated paused seeks during buffering or fade-out.
      // Only the soundtrack loops. Two native loops can race and repeatedly seek
      // WebKit between the first and last frame before the audio wraps.
      if (run && clip.ended && music.currentTime > clip.duration - 0.3) return
      // Let the decoder present frames. Correct significant drift, not ordinary frame jitter.
      if (clip.readyState >= 1 && !clip.seeking) {
        const target = Math.min(music.currentTime, clip.duration)
        if (Math.abs(clip.currentTime - target) > (run ? 0.15 : 0.015)) clip.currentTime = target
      }
      if (run && clip.paused) {
        const token = ++attempt
        clip.play().catch(() => {
          // Some mobile power-saving modes block even silent inline video.
          if (!signal.aborted && token === attempt) setFallback(true)
        })
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    observer.observe(clip)
    const unsubscribe = music.subscribe(sync)
    clip.addEventListener('loadedmetadata', sync)
    clip.addEventListener('timeupdate', sync)
    reduced.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      controller.abort()
      observer.disconnect()
      unsubscribe()
      clip.removeEventListener('timeupdate', sync)
      clip.removeEventListener('loadedmetadata', sync)
      reduced.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      if (url) {
        clip.pause()
        clip.removeAttribute('src')
        clip.load()
        URL.revokeObjectURL(url)
      }
    }
  }, [base, version, fallback])

  const busy = state.wanted && (state.loading || (!fallback && waiting))
  const poster = <img src={base + 'poster.webp' + version} width="320" height="240" alt="" decoding="async" />
  return (
    <div className={styles.player} data-anim="portrait" data-dance-player={dance}>
      <div className={styles.stage} aria-hidden="true">
        {fallback ? <DanceStage dance={dance} fallback={poster} /> : (
          <div className={styles.film} data-dance-2d={dance} data-ready={ready}>
            {poster}
            <video ref={video} muted playsInline preload="none" disablePictureInPicture
              onLoadedData={() => { setReady(true); setWaiting(false) }}
              onPlaying={() => { setReady(true); setWaiting(false) }}
              onError={() => setFallback(true)} />
          </div>
        )}
        <svg className={styles.crown} viewBox="0 0 320 240" fill="none" stroke="currentColor">
          <path d="M0 177V96C0 32 40 0 120 0H139M320 177V96C320 32 280 0 200 0H181" strokeWidth=".8" />
          <path d="M4 133V96C4 35 43 4 120 4M316 133V96C316 35 277 4 200 4" strokeWidth=".6" />
          <circle cx="156" cy="2" r="7" strokeWidth="1.4" />
          <circle cx="164" cy="2" r="7" strokeWidth="1.4" />
          <path d="m161 -6 3 -4 3 4M160 -11l-1 -3m10 3 1 -3" strokeWidth="1.2" strokeLinecap="round" />
          <path fill="currentColor" stroke="none" d="M0 166q1 9 5 10-4 1-5 10-1-9-5-10 4-1 5-10M320 166q1 9 5 10-4 1-5 10-1-9-5-10 4-1 5-10M17 10q1 7 5 8-4 1-5 8-1-7-5-8 4-1 5-8M303 10q1 7 5 8-4 1-5 8-1-7-5-8 4-1 5-8" />
        </svg>
      </div>
      <button type="button" className={styles.sound} onClick={() => music.toggle()}
        aria-label={(state.wanted ? 'Tạm dừng ' : 'Phát ') + names[dance]}>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">
          {busy ? <circle className={styles.spinner} cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="2" fill="none" strokeDasharray="32 12" />
            : <path d={state.wanted ? 'M5 4h3.5v12H5zm6.5 0H15v12h-3.5z' : 'M6 3 17 10 6 17z'} />}
        </svg>
        <span role="status">{busy ? 'Đang tải…' : names[dance]}</span>
      </button>
    </div>
  )
}
