import type { Metadata, Viewport } from "next";
import { Manrope, Space_Grotesk, Syne } from "next/font/google";
import "./globals.css";

/** Display: Syne 800 for headlines. */
const syne = Syne({ variable: "--font-syne", subsets: ["latin"], weight: ["600", "700", "800"] });
/** Body copy. */
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });
/** Interface: labels, numbers, navigation. */
const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "The CodeBreakers Club · Breaking Codes, Creating Minds",
  description:
    "The CodeBreakers Club (TCB), Ramdeobaba University, Nagpur. Hackathons, workshops, competitive programming, design and a community of builders.",
  openGraph: {
    title: "The CodeBreakers Club",
    description: "Breaking Codes, Creating Minds. Meet Byte, race through our events and meet the crew.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#091026",
};

/**
 * Applies the saved theme before first paint so a returning visitor never sees the wrong
 * colours flash. The key matches THEME_KEY in lib/theme.ts.
 */
const themeBoot = `try{if(localStorage.getItem("tcb-theme")==="ink")document.documentElement.dataset.theme="ink"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${syne.variable} ${manrope.variable} ${spaceGrotesk.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
