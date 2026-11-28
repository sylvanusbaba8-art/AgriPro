import { Phone } from "lucide-react";
import { phoneContacts, type ContactSource } from "@/lib/contacts";

export function PhoneContacts({ d }: { d: ContactSource }) {
  const contacts = phoneContacts(d);
  return <div className="min-w-0 space-y-1">
    {contacts.length ? contacts.map((c, i) => <a key={i} href={c.href} className="flex w-fit max-w-full items-start gap-1.5 text-sm text-primary hover:underline">
      <Phone className="mt-0.5 size-3.5 shrink-0" />
      <span className="min-w-0 break-words">{c.number} <span className="text-xs text-muted-foreground">· {c.role}</span></span>
    </a>) : <span className="text-xs text-muted-foreground">Téléphone non renseigné</span>}
  </div>;
}