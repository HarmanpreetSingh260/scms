create table if not exists public.semester_fees (
  semester smallint primary key check (semester between 1 and 8),
  amount numeric(10, 2) not null check (amount > 0),
  updated_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.semester_fee_payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null constraint semester_fee_payments_student_id_fkey
    references public.users(id) on delete cascade,
  semester smallint not null check (semester between 1 and 8),
  amount numeric(10, 2) not null check (amount > 0),
  payment_reference text not null check (length(payment_reference) between 1 and 100),
  status text not null default 'pending' check (status in ('pending', 'paid', 'rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, semester)
);

create index if not exists semester_fee_payments_status_idx
  on public.semester_fee_payments(status, submitted_at);

drop trigger if exists semester_fees_set_updated_at on public.semester_fees;
create trigger semester_fees_set_updated_at
before update on public.semester_fees
for each row execute function public.set_updated_at();

drop trigger if exists semester_fee_payments_set_updated_at on public.semester_fee_payments;
create trigger semester_fee_payments_set_updated_at
before update on public.semester_fee_payments
for each row execute function public.set_updated_at();

alter table public.semester_fees enable row level security;
alter table public.semester_fee_payments enable row level security;

grant all on public.semester_fees, public.semester_fee_payments to service_role;

notify pgrst, 'reload schema';
