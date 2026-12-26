// SPDX-License-Identifier: MPL-2.0
import IntegrationHost from '../../../integration-host.jsx';
export function generateStaticParams() {
  return [{ statement: 'with' }, { statement: 'without' }];
}
export default async function Page({ params }) {
  const { statement } = await params;
  return <IntegrationHost base={'/integration-next/' + statement} />;
}
