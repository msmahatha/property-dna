import { ViewTransition } from "react";
/** Each page rises in as the last one leaves. The header stays put, so the site feels like one place. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <ViewTransition default="none" enter="page-in" exit="page-out"><div>{children}</div></ViewTransition>;
}
