import * as THREE from 'three'

export type V3 = [number, number, number]

export const damp = THREE.MathUtils.damp

// pan-y so a finger on the canvas still scrolls the page
export const CANVAS_STYLE = { touchAction: 'pan-y' } as const
export const GL = { antialias: true, powerPreference: 'low-power' } as const

// Palette (matches index.css)
export const AMBER = '#ffb547'
export const WOOD = '#c8935a'
export const WALL = '#2f6070'
export const CHALK = '#12343e'

export const FONT_DISPLAY = '"Bricolage Grotesque", system-ui, sans-serif'
export const FONT_BODY = '"Figtree", system-ui, sans-serif'
