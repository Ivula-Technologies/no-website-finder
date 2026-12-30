import { Anton, Archivo, Figtree, Gabarito, Young_Serif } from "next/font/google";

// Only used by the design pages. Downloaded at build time and served from this site.
export const figtree = Figtree({ subsets: ["latin"], preload: false });
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], preload: false });
const gabarito = Gabarito({ subsets: ["latin"], preload: false });
const youngSerif = Young_Serif({ subsets: ["latin"], weight: "400", preload: false });
const anton = Anton({ subsets: ["latin"], weight: "400", preload: false });

/** The headline type for each design, with the spacing that suits it. */
export const DISPLAY = {
  wide: `${archivo.className} font-black leading-[0.92] tracking-[-0.035em]`,
  round: `${gabarito.className} font-black leading-[0.92] tracking-[-0.03em]`,
  serif: `${youngSerif.className} font-normal leading-[1] tracking-[-0.02em]`,
  tall: `${anton.className} font-normal leading-[1] tracking-[-0.005em]`,
};
