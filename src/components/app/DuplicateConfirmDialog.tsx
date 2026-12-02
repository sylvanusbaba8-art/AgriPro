import { useEffect, useState } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

/** Two successive confirmations before recording a payment flagged as a possible duplicate. */
export function DuplicateConfirmDialog({ messages, onConfirm, onCancel }: { messages: string[] | null; onConfirm: () => void; onCancel: () => void }) {
  const [step, setStep] = useState(1);
  useEffect(() => setStep(1), [messages]);
  return (
    <AlertDialog open={!!messages} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{step === 1 ? "Doublon possible — Voulez-vous poursuivre ?" : "Êtes-vous sûr ?"}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              {step === 1 ? (
                <ul className="max-h-60 list-disc space-y-1 overflow-auto pl-5">{messages?.map((m, i) => <li key={i}>{m}</li>)}</ul>
              ) : <p>Ce versement sera enregistré malgré le doublon possible. Cette action met à jour le reste à payer.</p>}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuler</AlertDialogCancel>
          <AlertDialogAction onClick={(e) => { if (step === 1) { e.preventDefault(); setStep(2); } else onConfirm(); }}>
            {step === 1 ? "Poursuivre" : "Oui, enregistrer"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
