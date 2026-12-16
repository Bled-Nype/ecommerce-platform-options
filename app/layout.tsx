import type { Metadata, Viewport } from 'next';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource-variable/inter';
import './globals.css';
import { STORE_NAME } from '@/lib/config';

export const metadata: Metadata = {
  title: { default: `${STORE_NAME} | Glass lamps, tables and vessels`, template: `%s | ${STORE_NAME}` },
  description: `Lamps, tables and vessels built from glass blocks. Delivery in Kosovo, Albania, Montenegro and North Macedonia. Pay in cash.`,
};
export const viewport: Viewport = { themeColor: '#0a0a09' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <noscript>
          <style>{`.intro{display:none!important}`}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
