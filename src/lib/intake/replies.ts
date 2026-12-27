import { toSqft, type AreaUnit } from "../domain/area";
import { SKIPPED, type Answers } from "./flow";

/**
 * What the assistant says back to an answer, when there is something useful to say. Fixed sentences, never written by an AI.
 * They explain why an answer matters or what to ask for. They never judge the property, because nothing has been checked yet.
 */
export function replyTo(key: string, a: Answers): string | null {
  const x = a[key]; if (!x) return null;
  const v = x.value, skipped = v === SKIPPED, d = x.display;
  switch (key) {
    case "project": return `Thanks. Let's look into ${d}.`;
    case "developer": { const k = (v as { kind: string }).kind; return k === "named" ? `Noted. I'll have ${d}'s past projects checked too.` : k === "individual" ? "With an individual seller, the ownership papers matter most." : k === "unknown" ? "Worth finding out. The name should be on the brochure or the agreement." : null; }
    case "location": { const l = v as { locality: string; city: string }; return `Got it, ${l.locality} in ${l.city}.`; }
    case "inclusions": return v === "base_only" ? "Then you'll pay more than this in all. I'll work out the taxes and charges I can." : v === "all_in" ? "Good. Ask for that in writing, item by item." : "Ask the seller for an itemised cost sheet. It often changes the picture.";
    case "area_basis": return v === "super_built_up" ? "That counts walls and a share of common areas, so the space you can use is smaller." : v === "carpet" ? "Good. That's the area you can actually use." : null;
    case "carpet_area": {
      if (skipped) return "No problem. Ask the seller for it, because it's the fairest way to compare prices.";
      const s = a.size?.value as { value: number; unit: AreaUnit } | undefined, total = s ? toSqft(s.value, s.unit) : null;
      return total ? `So about ${Math.round(((v as number) / total) * 100)}% of the quoted size is space you can use.` : null;
    }
    case "status": return v === "pre_launch" ? "Be careful with token money. A project usually has to be registered with RERA before it can take bookings." : v === "under_construction" ? "I'll have the promised date compared with the registered one." : v === "ready" ? "Then the occupancy certificate matters. I'll ask about it." : v === "resale" ? "Then the ownership papers and any open loan matter. I'll ask about both." : null;
    case "possession": return skipped ? null : "Noted. That gets compared with the date on record.";
    case "rera": return skipped ? "That's fine. The project can be searched by name." : "Noted. I'll have it checked against this exact project.";
    case "land_class": return v === "agricultural" ? "You may need a conversion order before you can build a home on it." : null;
    case "layout_approval": return v === "no" ? "Take care here. Home loans and building permission can depend on that approval." : null;
    case "loan": return v === "yes" ? "The lender has to release it before the sale. Ask for that letter in writing." : null;
    case "oc": return v === "no" ? "That's important. The certificate shows the building is approved for people to live in." : null;
    default: return null;
  }
}
