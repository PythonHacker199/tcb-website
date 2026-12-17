import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

/** Plus Jakarta Sans for everything: headlines (800), body copy and interface labels. */
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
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
      className={`${jakarta.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
