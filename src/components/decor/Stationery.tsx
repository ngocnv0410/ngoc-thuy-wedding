import { BotanicalCorner, type BotanicalCornerName, type BotanicalVariant } from './BotanicalCorner'
import styles from './Stationery.module.css'

const papers = import.meta.glob<string>('../../assets/decor/paper-*-*.webp', { eager: true, query: '?url', import: 'default' })

interface StationeryProps {
  /** Seed của nền loang — mỗi scene một seed để hoạ tiết không lặp. */
  seed: number
  /** Hoa lá watercolor ở hai góc đối nhau; giữ tên prop cũ để tương thích. */
  drapes?: BotanicalCornerName[]
  decoration?: BotanicalVariant
  tone?: 'light' | 'dark'
}

/**
 * Nền "tờ thiệp": giấy sáng, vân cẩm thạch nhạt và cành lá be–olive ở góc. Đặt làm con
 * đầu tiên của scene; tự cắt phần tràn của trang trí nên scene không cần `overflow: hidden`
 * (giữ nguyên vùng tương tác nội dung).
 */
export function Stationery({ seed, drapes, decoration, tone = 'light' }: StationeryProps) {
  return (
    <div className={styles.stationery} data-tone={tone} aria-hidden="true">
      <img className={styles.wash} src={papers[`../../assets/decor/paper-${seed}-${tone}.webp`] ?? papers[`../../assets/decor/paper-5-${tone}.webp`]}
        width="320" height="544" alt="" loading="lazy" decoding="async" data-anim="wash" />
      {(drapes ?? ['top-left', 'bottom-right']).map((corner, index) => (
        <BotanicalCorner key={corner} corner={corner} index={index} variant={decoration ?? (drapes ? 'cover' : 'section')} />
      ))}
    </div>
  )
}
