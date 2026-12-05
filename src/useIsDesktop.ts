import { useEffect, useState } from 'react'

/** true en pantallas de 768 px o más (las secciones fijadas solo van en escritorio) */
export function useIsDesktop() {
  const [is, setIs] = useState(() => window.matchMedia('(min-width: 768px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const on = () => setIs(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return is
}
