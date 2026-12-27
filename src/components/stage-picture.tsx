import Image, { type StaticImageData } from "next/image";
/** What a dark panel says about a property, with its picture beside it when it has one. */
export function StageTop({ pic, children }: { pic: { src: StaticImageData; alt: string } | null; children: React.ReactNode }) {
  if (!pic) return <div>{children}</div>;
  return <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[1fr_minmax(0,31rem)]"><div className="min-w-0">{children}</div><div className="relative -order-1 aspect-[3/2] overflow-hidden rounded-lg lg:order-1 lg:aspect-auto lg:min-h-[24rem] print:hidden"><Image src={pic.src} alt={pic.alt} fill priority placeholder="blur" sizes="(max-width: 1024px) 100vw, 500px" className="object-cover" /></div></div>;
}
