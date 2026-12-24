// The name is always next to the picture, so screen readers can skip it.
// Without a picture an empty tile keeps the cards aligned.
export function Picture({ src }: { src?: string }) {
  if (!src) return <div className="picture" />;
  // eslint-disable-next-line @next/next/no-img-element -- already small, and private to one person
  return <img className="picture" src={src} alt="" width={384} height={520} loading="lazy" />;
}
