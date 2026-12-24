import '@fontsource-variable/figtree';
import '@fontsource/gochi-hand';
import './globals.css';

export const metadata = {
  title: 'Feynman — Learn by teaching',
  description:
    'Explain a topic in your own words. A curious AI student finds the gaps in your explanation until it is airtight.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
