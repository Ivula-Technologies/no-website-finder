import { Providers } from "@/components/Providers";

// Follows the device's light/dark setting before first paint.
const theme = `try{if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')}catch(e){}`;

/** The private app. Design pages (/p) and the opt-out page (/u) are outside it, and need no sign-in. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <><script dangerouslySetInnerHTML={{ __html: theme }} /><Providers>{children}</Providers></>;
}
