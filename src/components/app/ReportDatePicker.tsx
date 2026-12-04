import { useState } from "react";
import { CalendarIcon } from "lucide-react";
import { fr } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDate, todayISO } from "@/lib/format";

export function ReportDatePicker({ label, value, onChange }: { label: string; value: string; onChange: (date: string) => void }) {
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(`${value}T12:00:00`) : undefined;
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="text-sm font-medium">{label}</div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-full justify-start bg-card font-normal" aria-label={label}>
            <CalendarIcon /> {value ? formatDate(value) : "Choisir une date"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar mode="single" locale={fr} selected={selected} {...(selected ? { defaultMonth: selected } : {})}
            captionLayout="dropdown" startMonth={new Date(1900, 0)} endMonth={new Date(2100, 11)}
            onSelect={(date) => { if (date) { onChange(todayISO(date)); setOpen(false); } }}
            autoFocus className="pointer-events-auto p-3" />
        </PopoverContent>
      </Popover>
    </div>
  );
}