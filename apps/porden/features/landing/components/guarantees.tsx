import { guarantees } from '../content';
import { GuaranteeList } from './guarantee-list';
import { Illo } from './illo';

/** Built to fail safely: four promises, each beside the illustration of the part that keeps it. */
export function Guarantees() {
  return (
    <GuaranteeList
      items={guarantees.map((promise) => ({
        title: promise.title,
        body: promise.body,
        figure: <Illo crop="small" name={promise.figure} />,
      }))}
    />
  );
}
