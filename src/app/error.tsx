"use client";
import { Button } from "@/components/ui/button";
export default function Error({ reset }: { reset: () => void }) { return <main id="main" className="wrap py-24"><h1 className="text-4xl">This page didn&apos;t load</h1><p className="mt-3 text-muted">Nothing you entered has been lost. Try again.</p><Button className="mt-6" onClick={reset}>Try again</Button></main>; }
