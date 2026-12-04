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
        Your transfer may still be in progress. Reopen this page, sign in, and check the existing
        transfer before you start another one.
      </p>
      <button onClick={reset}>Reopen page</button>
    </section>
  );
}
