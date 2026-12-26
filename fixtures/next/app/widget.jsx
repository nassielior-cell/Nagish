// SPDX-License-Identifier: MPL-2.0
'use client';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import WithStatement from '../generated/with.jsx';
import WithoutStatement from '../generated/without.jsx';
export default function FixtureWidget() {
  const path = usePathname();
  if (path.startsWith('/integration-next/without')) return <WithoutStatement />;
  if (path.startsWith('/integration-next/with')) return <WithStatement />;
  return (
    <Script
      src="http://127.0.0.1:4173/widget/loader.js"
      id="accessibility-preferences"
      data-aw-language="auto"
      data-aw-default-language="en"
      strategy="afterInteractive"
    />
  );
}
