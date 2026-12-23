import { Archivo, Figtree, Fraunces } from "next/font/google";

// Only used by the design pages. Downloaded at build time and served from this site.
export const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], preload: false });
export const figtree = Figtree({ subsets: ["latin"], preload: false });
export const fraunces = Fraunces({ subsets: ["latin"], axes: ["SOFT", "opsz"], preload: false });
