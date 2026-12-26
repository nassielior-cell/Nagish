// SPDX-License-Identifier: MPL-2.0
import Link from 'next/link';
import FixtureWidget from './widget.jsx';
import Cart from './cart.jsx';
import './style.css';
export const metadata = { title: 'STILL / Next.js compatibility demo' };
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>
        <header>
          <strong>STILL / studio</strong>
          <nav aria-label="Main navigation">
            <Link href="/">Home</Link>
            <Link href="/product">Product</Link>
            <a href="http://127.0.0.1:4173/en/accessibility/">Accessibility statement</a>
          </nav>
          <Cart />
        </header>
        {children}
        <footer>Original local Next.js fixture. No actual purchases.</footer>
        <FixtureWidget />
      </body>
    </html>
  );
}
