import styles from './Opening.module.css'

/** Both leaves share the same viewport composition; floral corners scale uniformly. */
export function Door({ side }: { side: 'left' | 'right' }) {
  return <div className={styles.door} data-door={side}>
    <div className={styles.gateArtwork} aria-hidden="true">
      <svg className={styles.gateFrame} viewBox="0 0 1000 1000" preserveAspectRatio="none" fill="none" focusable="false">
        <path d="M20 0H980Q980 20 1000 20V980Q980 980 980 1000H20Q20 980 0 980V20Q20 20 20 0Z" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className={styles.gateCorner} data-gate-corner="top-left" />
      <span className={styles.gateCorner} data-gate-corner="top-right" />
      <span className={styles.gateCorner} data-gate-corner="bottom-left" />
      <span className={styles.gateCorner} data-gate-corner="bottom-right" />
      <span className={styles.gateSeam} />
    </div>
    <span className={styles.doorShade} data-shade={side} />
  </div>
}
