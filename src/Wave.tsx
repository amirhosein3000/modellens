import { useEffect, useRef } from 'react'
// Static optical interference illustration. Coordinates are normalized to the hero.
export function Wave() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    function draw() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        r = Math.min(devicePixelRatio, 2)
      canvas.width = w * r
      canvas.height = h * r
      const ctx = canvas.getContext('2d')!
      ctx.scale((w * r) / 1440, (h * r) / 410)
      let seed = 67
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      for (let i = 0; i < 800; i++) {
        const x = rand() * 1440,
          y = rand() * 410
        ctx.fillStyle = 'rgba(104,230,226,' + rand() * 0.45 + ')'
        ctx.beginPath()
        ctx.arc(x, y, rand() * 0.95, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'lighter'
      for (let side = 0; side < 2; side++) {
        ctx.save()
        if (side) {
          ctx.translate(1440, 0)
          ctx.scale(-1, 1)
        }
        function y(x: number, t: number) {
          const a = side ? 0.52 : -0.31
          return (
            173 +
            77 * Math.sin(x / 110 - 1.42 + a + t * 3.55) +
            64 * Math.sin(x / 75 + 0.4 - a + t * 1.4) +
            t * 96 +
            x * 0.09
          )
        }
        for (let i = 0; i < 84; i++) {
          const t = i / 83
          const grad = ctx.createLinearGradient(0, 0, 550, 0)
          const hue = side ? '25,187,193' : '19,198,174'
          const alpha = 0.17 + 0.36 * Math.pow(Math.sin(t * 7), 8)
          grad.addColorStop(0, 'rgba(' + hue + ',' + alpha + ')')
          grad.addColorStop(0.38, 'rgba(' + hue + ',' + alpha * 0.86 + ')')
          grad.addColorStop(0.7, 'rgba(' + hue + ',' + alpha * 0.27 + ')')
          grad.addColorStop(1, 'rgba(' + hue + ',0)')
          ctx.strokeStyle = grad
          ctx.lineWidth = i % 13 === 0 ? 1.12 : 0.64
          ctx.beginPath()
          for (let x = -5; x < 550; x += 3) ctx.lineTo(x, y(x, t))
          ctx.stroke()
        }
        for (let i = 0; i < 4400; i++) {
          const x = rand() * 480,
            t = rand(),
            v = y(x, t) + (rand() - 0.5) * Math.pow(rand(), 3) * 180
          ctx.fillStyle = 'rgba(77,244,218,' + rand() * 0.48 * (1 - x / 480) + ')'
          ctx.fillRect(x, v, 1.35, 1.35)
        }
        for (let i = 0; i < 11; i++) {
          const x = rand() * 320,
            v = y(x, rand()),
            g = ctx.createRadialGradient(x, v, 0, x, v, 10)
          g.addColorStop(0, '#96fff4')
          g.addColorStop(0.15, '#41fcebce')
          g.addColorStop(0.26, '#19cebb44')
          g.addColorStop(1, '#0eb9c000')
          ctx.fillStyle = g
          ctx.fillRect(x - 14, v - 14, 28, 28)
        }
        ctx.restore()
      }
    }
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])
  return <canvas aria-hidden="true" ref={ref} />
}
