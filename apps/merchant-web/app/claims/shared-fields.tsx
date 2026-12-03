import { ALL_FIELDS, FIELD_LABEL, type ClaimField } from './copy';

export function SharedFields(props: { heading: string; approved: readonly ClaimField[] }) {
  const withheld = ALL_FIELDS.filter((field) => !props.approved.includes(field));
  return (
    <>
      <h3>{props.heading}</h3>
      <ul className="claims-plain">
        {ALL_FIELDS.filter((field) => props.approved.includes(field)).map((field) => (
          <li key={field}>{FIELD_LABEL[field]}</li>
        ))}
      </ul>
      {withheld.length > 0 && (
        <p className="hint">
          Not shared: {withheld.map((field) => FIELD_LABEL[field].toLowerCase()).join(', ')}.
        </p>
      )}
    </>
  );
}
