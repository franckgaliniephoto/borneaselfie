import type { Status } from "./constants";

export interface Booth {
  id: string;
  name: string;
  model: string;
  serial_or_internal_reference: string | null;
  description: string | null;
  active: boolean;
}

export interface Package {
  id: string;
  booth_model: string;
  name: string;
  description: string | null;
  price_cents: number;
  print_count: number;
  unlimited_photos: boolean;
  gif_enabled: boolean;
  boomerang_enabled: boolean;
  video_enabled: boolean;
  private_gallery_enabled: boolean;
  custom_template_enabled: boolean;
  email_sharing_enabled: boolean;
  weekday_only: boolean;
  active: boolean;
}

export interface Reservation {
  id: string;
  reservation_number: string;
  status: Status;
  customer_last_name: string;
  customer_first_name: string;
  customer_address: string;
  customer_postal_code: string;
  customer_city: string;
  customer_phone: string;
  customer_email: string;
  event_type: string;
  event_type_other: string | null;
  event_name: string | null;
  guest_count: number | null;
  event_location_name: string | null;
  event_address: string | null;
  event_postal_code: string | null;
  event_city: string | null;
  event_start_at: string | null;
  event_end_at: string | null;
  rental_start_at: string;
  rental_end_at: string;
  delivery_required: boolean;
  delivery_address: string | null;
  delivery_instructions: string | null;
  on_site_contact: string | null;
  booth_id: string | null;
  package_id: string | null;
  print_count: number | null;
  base_price_cents: number;
  delivery_fee_cents: number;
  discount_cents: number;
  total_price_cents: number;
  deposit_amount_cents: number;
  balance_amount_cents: number;
  security_deposit_amount_cents: number;
  public_notes: string | null;
  internal_notes: string | null;
  consent_privacy: boolean;
  consent_marketing: boolean;
  created_at: string;
  updated_at: string;
  validated_at: string | null;
  rejected_at: string | null;
  cancelled_at: string | null;
}

export interface ContractRow {
  id: string;
  reservation_id: string;
  contract_number: string;
  storage_path: string;
  file_name: string;
  version: number;
  generated_at: string;
  sent_at: string | null;
  email_status: string | null;
}

export interface EmailLog {
  id: string;
  reservation_id: string | null;
  email_type: string;
  recipient: string;
  status: string;
  error_message: string | null;
  attempt_count: number;
  sent_at: string | null;
  created_at: string;
}
