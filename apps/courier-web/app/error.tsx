'use client';
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="panel result" role="alert">
      <h1>Porden could not display this page.</h1>
      <p>
        The error does not show whether this site created a case. Reopen the page and check your
        receipt before you submit again.
      </p>
      <button onClick={reset}>Reopen page</button>
    </section>
  );
}
