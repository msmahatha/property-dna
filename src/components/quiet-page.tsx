import Image from "next/image";
import home from "@/images/home.webp";
/** A page with one thing to do, beside a picture of the kind of place it is all about. */
export const QuietPage = ({ children }: { children: React.ReactNode }) => (
  <div className="edge py-4 sm:py-8"><div className="grid overflow-hidden rounded-xl border border-[#DDE5EE] bg-white lg:min-h-[34rem] lg:grid-cols-[1.1fr_1fr]">
    <div className="relative h-44 lg:h-auto"><Image src={home} alt="" fill priority placeholder="blur" sizes="(max-width: 1024px) 100vw, 620px" className="object-cover object-[58%_60%]" /></div>
    <div className="flex flex-col justify-center p-7 sm:p-14">{children}</div></div></div>
);
