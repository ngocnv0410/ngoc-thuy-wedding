/** Background piano starts only after a guest's explicit choice. */
type Listener = () => void
interface MusicState {
  playing: boolean
  wanted: boolean
  requested: boolean
  loading: boolean
  error: boolean
}
const TARGET_VOLUME = 0.35
const FADE_IN_MS = 2000
const FADE_OUT_MS = 600

export class MusicPlayer {
  private audio: HTMLAudioElement | undefined
  private src = ''
  private startSeconds = 0
  private positioned = false
  private fadeFrame = 0
  private intent = 0
  private suspended = false
  private background = false
  private listeners = new Set<Listener>()
  private state: MusicState = { playing: false, wanted: false, requested: false, loading: false, error: false }

  configure(src: string, startSeconds = 0) {
    const start = Number.isFinite(startSeconds) ? Math.max(0, startSeconds) : 0
    if (src === this.src && start === this.startSeconds) return
    ++this.intent
    cancelAnimationFrame(this.fadeFrame)
    this.audio?.pause()
    this.src = src
    this.startSeconds = start
    this.positioned = false
    this.suspended = false
    if (this.audio) {
      // Reuse the mounted element so native controls and user-gesture playback stay connected.
      this.audio.volume = 0
      this.audio.preload = 'none'
      this.audio.loop = start === 0
      // Assigning src resets media selection; explicit load() can fetch even with preload=none.
      this.audio.src = src
    }
    this.update({ playing: false, wanted: false, requested: false, loading: false, error: false })
  }

  bindPageLifecycle() {
    const hide = () => {
      this.background = true
      this.suspended = false
      // A locked phone can freeze animation frames before the usual fade ends.
      this.pause(true)
    }
    const sync = () => {
      if (document.hidden) hide()
      else this.background = false
    }
    document.addEventListener('visibilitychange', sync)
    document.addEventListener('freeze', hide)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', sync)
    sync()
    return () => {
      document.removeEventListener('visibilitychange', sync)
      document.removeEventListener('freeze', hide)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', sync)
    }
  }

  private positionStart() {
    const audio = this.audio
    if (!audio || this.positioned || audio.readyState < 1) return
    const start = Number.isFinite(audio.duration) && this.startSeconds >= audio.duration ? 0 : this.startSeconds
    try {
      audio.currentTime = start
      this.positioned = true
    } catch { /* Metadata is not yet seekable; retry before playing. */ }
  }
  /** True during the short fade-out too, until the media clock actually stops. */
  get advancing() { return Boolean(this.audio && !this.audio.paused && !this.audio.ended) }
  /** Media time keeps choreography aligned across pauses, seeks and loops. */
  get currentTime() { return this.audio?.currentTime ?? 0 }
  get playing() { return this.state.playing }
  getPlaying = () => this.state.playing
  getSnapshot = () => this.state
  subscribe = (listener: Listener) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private update(patch: Partial<MusicState>) {
    if (Object.entries(patch).every(([key, value]) => this.state[key as keyof MusicState] === value)) return
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((listener) => listener())
  }

  private ensureAudio() {
    if (!this.src) return
    if (this.audio) return this.audio
    // Setting preload before src avoids downloading music on the first page load.
    const audio = this.audio = new Audio()
    audio.preload = 'none'
    audio.loop = this.startSeconds === 0
    audio.volume = 0
    audio.src = this.src
    audio.addEventListener('loadstart', () => { this.positioned = false })
    audio.addEventListener('loadedmetadata', () => {
      this.positionStart()
      if (!this.state.wanted) this.update({ loading: false })
    })
    // Renderers also need a paused seek to update the displayed pose.
    audio.addEventListener('seeked', () => this.listeners.forEach((listener) => listener()))
    audio.addEventListener('ended', () => {
      if (!this.startSeconds || !this.state.wanted) return
      this.positioned = false
      this.positionStart()
      this.play()
    })
    audio.addEventListener('play', () => {
      if (this.background) return this.pause(true)
      if (!audio.paused) this.update({ wanted: true, requested: true, error: false })
    })
    audio.addEventListener('playing', () => {
      if (this.background) return this.pause(true)
      // A queued seek/loop event must not cancel a guest-requested fade-out.
      if (!this.state.wanted) return
      this.positionStart()
      this.update({ playing: true, loading: false, error: false })
      this.fade(TARGET_VOLUME, FADE_IN_MS)
    })
    audio.addEventListener('pause', () => {
      // Ignore a queued pause from the previous source if the new track already started.
      if (!audio.paused && !audio.ended) return
      // An offset track loops from its chosen start, unless the guest paused it.
      if (audio.ended && this.startSeconds > 0 && this.state.wanted) return
      ++this.intent
      cancelAnimationFrame(this.fadeFrame)
      this.update({ wanted: false, playing: false, loading: false })
    })
    let waitingAt = 0
    audio.addEventListener('waiting', () => {
      waitingAt = audio.currentTime
      if (this.state.wanted) this.update({ loading: true })
    })
    // WebKit can resume a loop at HAVE_CURRENT_DATA without another canplay/playing
    // event. Wake the dance once the audio clock itself confirms playback.
    audio.addEventListener('timeupdate', () => {
      if (this.state.loading && this.state.wanted && this.state.playing &&
        !audio.paused && !audio.seeking && audio.readyState >= 2 &&
        Math.abs(audio.currentTime - waitingAt) > 0.05) this.update({ loading: false })
    })
    audio.addEventListener('canplay', () => this.update({ loading: false }))
    audio.addEventListener('error', () => {
      ++this.intent
      cancelAnimationFrame(this.fadeFrame)
      this.update({ playing: false, wanted: false, loading: false, error: true })
    })
    return audio
  }

  /** Native controls and the floating button operate the same persistent audio element. */
  mountControls(container: HTMLElement, title: string): () => void {
    const audio = this.ensureAudio()
    if (!audio) return () => {}
    audio.controls = true
    audio.setAttribute('aria-label', title)
    container.append(audio)
    return () => audio.remove()
  }

  private fade(to: number, ms: number, done?: () => void) {
    const audio = this.audio
    if (!audio) return
    cancelAnimationFrame(this.fadeFrame)
    const from = audio.volume
    const start = performance.now()
    const step = (now: number) => {
      // A frame already queued by the browser can carry a timestamp before start.
      const t = Math.max(0, Math.min(1, (now - start) / ms))
      audio.volume = from + (to - from) * t
      if (t < 1) this.fadeFrame = requestAnimationFrame(step)
      else done?.()
    }
    this.fadeFrame = requestAnimationFrame(step)
  }

  /** Read metadata after an explicit choice; leave the full download to play(). */
  prepare() {
    const audio = this.ensureAudio()
    if (!audio || (this.state.requested && !this.state.error)) return
    audio.preload = 'metadata'
    this.update({ requested: true, loading: audio.readyState < 1, error: false })
    audio.load()
  }

  /** Call synchronously inside the guest's click/tap, including on iPhone. */
  play() {
    if (this.background) return
    const audio = this.ensureAudio()
    if (!audio) return
    if (this.playing && !audio.paused) return
    this.positionStart()
    const intent = ++this.intent
    cancelAnimationFrame(this.fadeFrame)
    // Resume during the short fade-out without waiting for a new 'playing' event.
    if (!audio.paused && audio.readyState >= 2) {
      this.update({ wanted: true, playing: true, loading: false, error: false })
      this.fade(TARGET_VOLUME, FADE_IN_MS)
      return
    }
    if (this.state.error) audio.load()
    audio.volume = 0
    this.update({ wanted: true, requested: true, loading: audio.readyState < 2, error: false })
    audio.play().catch(() => {
      // A cancelled, older play() promise must not overwrite a later user choice.
      if (intent === this.intent) this.update({ playing: false, wanted: false, loading: false, error: true })
    })
  }

  pause(immediate = false) {
    ++this.intent
    const wasPlaying = this.playing
    this.update({ wanted: false, playing: false, loading: false })
    cancelAnimationFrame(this.fadeFrame)
    if (wasPlaying && !immediate) this.fade(0, FADE_OUT_MS, () => this.audio?.pause())
    else this.audio?.pause()
  }

  toggle() {
    if (this.state.wanted || this.playing) this.pause()
    else this.play()
  }

  suspend() {
    if (!this.state.wanted && !this.playing) return
    this.suspended = true
    this.pause()
  }

  resume() {
    if (!this.suspended) return
    this.suspended = false
    this.play()
  }
}

export const music = new MusicPlayer()
