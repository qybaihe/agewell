import type { ReactNode } from 'react'

export function QrFrame({
  dataUrl,
  alt,
  expired = false,
  overlay
}: {
  dataUrl?: string
  alt: string
  expired?: boolean
  overlay?: ReactNode
}) {
  return (
    <div className={`qr-frame${expired ? ' is-expired' : ''}`}>
      {dataUrl ? (
        <img src={dataUrl} alt={alt} />
      ) : (
        <div className="qr-frame__placeholder" aria-hidden="true">
          QR
        </div>
      )}
      {overlay ? <div className="qr-frame__overlay">{overlay}</div> : null}
    </div>
  )
}

export function QrCountdown({ children }: { children: ReactNode }) {
  return (
    <p className="qr-countdown" role="timer">
      {children}
    </p>
  )
}
