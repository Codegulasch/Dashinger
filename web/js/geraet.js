// Was nur für dieses Gerät gilt: Wandtablet, eigene Startseite, Sprache. Liegt im Browser, nicht auf dem Server.
import { useState, useEffect } from '../lib/preact-htm.js';

const ABLAGE = 'dashinger.geraet';
export const VORGABE = { wand: false, vollbild: true, wach: true, zurueck: 3, dunkel: false, dunkelVon: 22, dunkelBis: 6, ohne: [], raeume: null };
const lesen = () => { try { return { ...VORGABE, ...JSON.parse(localStorage.getItem(ABLAGE)) }; } catch { return { ...VORGABE }; } };
let jetzt = lesen();
const leser = new Set();
export const geraet = () => jetzt;
export function setzen(teil) { jetzt = { ...jetzt, ...teil }; try { localStorage.setItem(ABLAGE, JSON.stringify(jetzt)); } catch { /* gilt dann bis zum Neuladen */ } leser.forEach((f) => f()); }
export function useGeraet() { const [, f] = useState(0); useEffect(() => { const g = () => f((n) => n + 1); leser.add(g); return () => leser.delete(g); }, []); return jetzt; }
// Nachtzeit, auch über Mitternacht hinweg
export const inRuhe = (stunde, von, bis) => (von === bis ? false : von < bis ? stunde >= von && stunde < bis : stunde >= von || stunde < bis);
export const vollbildMoeglich = () => Boolean(document.documentElement.requestFullscreen);
export const wachMoeglich = () => Boolean(navigator.wakeLock);
