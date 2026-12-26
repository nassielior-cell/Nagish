// SPDX-License-Identifier: MPL-2.0
import IntegrationHost from '../../../integration-host.jsx';
export default function Page({ statement }) {
  return <IntegrationHost base={'/integration-pages/' + statement} product />;
}
export async function getServerSideProps({ params }) {
  return { props: { statement: params.statement } };
}
