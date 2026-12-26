// SPDX-License-Identifier: MPL-2.0
import WithStatement from '../generated/with.jsx';
import WithoutStatement from '../generated/without.jsx';
export default function App({ Component, pageProps, router }) {
  return (
    <>
      {router.asPath.startsWith('/integration-pages/without') ? (
        <WithoutStatement />
      ) : (
        <WithStatement />
      )}
      <Component {...pageProps} />
    </>
  );
}
