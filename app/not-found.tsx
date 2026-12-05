import Link from "next/link";
import { Ic, P } from "@/components/ui/icons";

/** Friendly 404: a way forward instead of a dead end. */
export default function NotFound() {
  return (
    <div className="wrap nf">
      <p className="eyebrow">Page not found</p>
      <h1 className="h2">This page doesn’t exist, but your claim still matters.</h1>
      <p className="lead">The link may be old or mistyped. Here’s where you can go next.</p>
      <div className="row" style={{ gap: 12 }}>
        <Link className="btn btn-primary" href="/check">
          Check my claim <Ic d={P.arrow} />
        </Link>
        <Link className="btn btn-secondary" href="/">
          Go to the home page
        </Link>
      </div>
    </div>
  );
}
