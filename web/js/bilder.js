// Kleine Zeichnungen für die Kacheln auf Start.
import { html } from '../lib/preact-htm.js';

export const Lampe = () => html`<svg aria-hidden="true" width="30" height="34" viewBox="0 0 30 34"><circle cx="15" cy="20" r="13" fill="#FFCB6B" opacity=".35" /><path d="M15 1V9" stroke="currentColor" stroke-width="1.6" opacity=".55" /><path d="M11 9H19L25 20H5Z" fill="#E09A1F" /><path d="M8 20H22A7 7 0 0 1 8 20Z" fill="#FFE3A6" /></svg>`;
export const FensterBild = () => html`<svg aria-hidden="true" width="30" height="34" viewBox="0 0 30 34"><rect x="3" y="5" width="20" height="24" rx="1.5" fill="#BFDDEC" stroke="#6B7A85" stroke-width="1.8" /><path d="M23 5L29 9V33L23 29Z" fill="#7FB9D8" stroke="#6B7A85" stroke-width="1.5" stroke-linejoin="round" /></svg>`;
