import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
export function Modal({
  title,
  kicker,
  close,
  children,
  wide = false,
  art,
}: {
  title: string
  kicker?: string
  close?: () => void
  children: ReactNode
  wide?: boolean
  art?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={'dialog ' + (wide ? 'wide' : '')}
      onCancel={(e) => {
        e.preventDefault()
        close?.()
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current!.getBoundingClientRect()
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close?.()
        }
      }}
    >
      <div className="dialog-inner">
        {art && (
          <div
            className="dialog-art"
            style={{ backgroundImage: 'url(' + art + ')' }}
          />
        )}
        {close && (
          <button
            className="dialog-x iconbtn"
            aria-label="Schließen"
            onClick={close}
          >
            <X size={20} />
          </button>
        )}
        <header className="dialog-title">
          {kicker && <div className="eyebrow">{kicker}</div>}
          <h2>{title}</h2>
        </header>
        {children}
      </div>
    </dialog>
  )
}
