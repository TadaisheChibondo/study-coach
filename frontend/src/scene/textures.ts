import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'

/** True once the web fonts are loaded, so canvas text doesn't bake in a fallback font. */
export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    Promise.all([
      document.fonts.load('700 64px "Bricolage Grotesque"'),
      document.fonts.load('500 40px "Figtree"'),
    ])
      .catch(() => undefined)
      .then(() => {
        if (alive) setReady(true)
      })
    return () => {
      alive = false
    }
  }, [])
  return ready
}

/**
 * Draws on a 2D canvas and turns it into a texture. `key` must change whenever
 * what you draw changes (content, fonts-ready flag); `draw` itself is not a dependency.
 */
export function useCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  key: string
): THREE.CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (ctx) draw(ctx, width, height)
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    return tex
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, key])

  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

export function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  let truncated = false
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (!line || ctx.measureText(test).width <= maxWidth) {
      line = test
    } else {
      lines.push(line)
      line = word
      if (lines.length === maxLines) {
        truncated = true
        line = ''
        break
      }
    }
  }
  if (line && lines.length < maxLines) lines.push(line)
  if (truncated && lines.length) {
    let last = lines[lines.length - 1]
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1)
    lines[lines.length - 1] = `${last}…`
  }
  return lines
}
