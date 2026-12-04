import {
  BedDouble,
  CircleDollarSign,
  FlaskConical,
  HeartPulse,
  Pill,
  Scissors,
  ShoppingBag,
  Stethoscope,
  Syringe,
  type LucideIcon,
} from "lucide-react";
import type { PaymentCategory } from "@/lib/constants";

export const CATEGORY_ICON: Record<PaymentCategory, LucideIcon> = {
  CONSULTATION: Stethoscope,
  VACCINATION: Syringe,
  SURGERY: HeartPulse,
  HOSPITALIZATION: BedDouble,
  LAB: FlaskConical,
  GROOMING: Scissors,
  PETSHOP: ShoppingBag,
  MEDICATION: Pill,
  OTHER: CircleDollarSign,
};

/** Un cobro tal como lo necesita la lista (todo serializable). */
export interface PaymentRowData {
  id: string;
  amountCents: number;
  amountLabel: string;
  /** Para precargar el diálogo de edición ("25.000" / "25.000,50"). */
  amountInput: string;
  category: string;
  method: string;
  description: string | null;
  timeLabel: string;
  /** yyyy-MM-dd en la zona de la clínica. */
  dateInput: string;
  petId: string | null;
  petName: string | null;
  species: string | null;
  photoUrl: string | null;
  ownerId: string | null;
  ownerName: string | null;
}

export interface DayGroup {
  key: string;
  label: string;
  totalLabel: string;
  count: number;
  rows: PaymentRowData[];
}

/** Opción del selector de cliente: una mascota (con su dueño principal) o un dueño solo. */
export interface ClientOption {
  key: string;
  kind: "pet" | "owner";
  petId: string | null;
  ownerId: string | null;
  label: string;
  hint?: string;
  species?: string;
  photoUrl?: string | null;
}

/** Valores iniciales del diálogo (nuevo cobro desde la ficha de una mascota, etc.). */
export interface PaymentDefaults {
  category?: string;
  petId?: string | null;
  ownerId?: string | null;
  /** Cliente ya resuelto (para mostrarlo sin tener la lista completa de opciones). */
  client?: ClientOption | null;
}
