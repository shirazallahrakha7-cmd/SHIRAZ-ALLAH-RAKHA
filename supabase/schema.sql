-- StreetBite Pakistani Street Food Delivery — Supabase PostgreSQL Schema & RLS
-- Run this in your Supabase SQL Editor to provision tables, constraints, triggers, and policies.

-- 1. Custom Enums
create type public.user_role as enum ('customer', 'vendor', 'rider', 'admin');
create type public.approval_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.fulfillment_type as enum ('delivery', 'self_pickup');
create type public.order_status as enum (
  'placed',
  'accepted',
  'preparing',
  'ready_for_pickup',
  'picked_up',
  'on_the_way',
  'delivered',
  'completed',
  'rejected',
  'cancelled'
);
create type public.complaint_status as enum ('open', 'in_review', 'resolved', 'dismissed');

-- 2. Profiles (Linked to auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null,
  phone text,
  role public.user_role not null default 'customer',
  city text not null default 'Karachi',
  area text not null default 'Burns Road',
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. Platform Settings (Commission configuration)
create table public.platform_settings (
  id integer primary key default 1 check (id = 1),
  default_commission_rate numeric(5, 4) not null default 0.1200 check (default_commission_rate >= 0 and default_commission_rate <= 0.5000),
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id, default_commission_rate)
values (1, 0.1200)
on conflict (id) do nothing;

-- 4. Stalls (One vendor profile owns a street food stall)
create table public.stalls (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  slug text unique not null,
  description text not null,
  city text not null,
  area text not null,
  address text not null,
  latitude double precision,
  longitude double precision,
  category text not null,
  prep_time_mins integer not null default 20 check (prep_time_mins > 0),
  delivery_fee_pkr integer not null default 120 check (delivery_fee_pkr >= 0),
  self_pickup_enabled boolean not null default true,
  cod_enabled boolean not null default true,
  approval_status public.approval_status not null default 'pending',
  is_open boolean not null default true,
  is_demo boolean not null default false,
  cover_image text,
  created_at timestamptz not null default now()
);

-- 5. Menu Items
create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  stall_id uuid not null references public.stalls(id) on delete cascade,
  name text not null,
  description text not null,
  category text not null,
  price_pkr integer not null check (price_pkr > 0),
  is_available boolean not null default true,
  spice_level text not null default 'Medium',
  image_url text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 6. Favourites
create table public.favourites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  stall_id uuid not null references public.stalls(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, stall_id)
);

-- 7. Orders (Strictly one stall/vendor per order)
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null,
  customer_id uuid not null references public.profiles(id),
  stall_id uuid not null references public.stalls(id),
  rider_id uuid references public.profiles(id),
  fulfillment_type public.fulfillment_type not null default 'delivery',
  payment_method text not null default 'cash_on_delivery' check (payment_method = 'cash_on_delivery'),
  delivery_address text,
  delivery_area text,
  customer_phone text not null,
  notes text,
  subtotal_pkr integer not null check (subtotal_pkr > 0),
  delivery_fee_pkr integer not null default 0 check (delivery_fee_pkr >= 0),
  commission_rate numeric(5, 4) not null default 0.1200,
  commission_pkr integer not null default 0 check (commission_pkr >= 0),
  total_pkr integer not null check (total_pkr > 0),
  status public.order_status not null default 'placed',
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. Order Items (Database-level guard ensuring every item belongs to the order's single stall)
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id),
  item_name text not null,
  unit_price_pkr integer not null check (unit_price_pkr > 0),
  quantity integer not null check (quantity > 0)
);

create or replace function public.enforce_single_vendor_order_item()
returns trigger
language plpgsql
as $$
declare
  v_order_stall_id uuid;
  v_item_stall_id uuid;
begin
  select stall_id into v_order_stall_id from public.orders where id = new.order_id;
  select stall_id into v_item_stall_id from public.menu_items where id = new.menu_item_id;
  if v_order_stall_id is null or v_item_stall_id is null or v_order_stall_id <> v_item_stall_id then
    raise exception 'All order items must belong to the same vendor stall as the order.';
  end if;
  return new;
end;
$$;

create trigger trg_enforce_single_vendor_order_item
before insert or update on public.order_items
for each row execute function public.enforce_single_vendor_order_item();

-- 9. Reviews (Only from real completed/delivered orders)
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references public.orders(id) on delete cascade,
  customer_id uuid not null references public.profiles(id),
  stall_id uuid not null references public.stalls(id),
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  created_at timestamptz not null default now()
);

-- 10. Complaints
create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  user_id uuid not null references public.profiles(id),
  subject text not null,
  description text not null,
  status public.complaint_status not null default 'open',
  admin_note text,
  created_at timestamptz not null default now()
);

-- 11. Helper function to read current user's role safely
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- 12. Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.platform_settings enable row level security;
alter table public.stalls enable row level security;
alter table public.menu_items enable row level security;
alter table public.favourites enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.reviews enable row level security;
alter table public.complaints enable row level security;

-- Profiles policies
create policy "Users can view own profile or admin views all"
  on public.profiles for select
  using (auth.uid() = id or public.current_user_role() = 'admin');

create policy "Users can update own non-privileged profile fields"
  on public.profiles for update
  using (auth.uid() = id or public.current_user_role() = 'admin');

-- Platform settings policies
create policy "Anyone authenticated can read commission settings"
  on public.platform_settings for select
  using (true);

create policy "Only admin can update platform settings"
  on public.platform_settings for update
  using (public.current_user_role() = 'admin');

-- Stalls policies
create policy "Public can read approved stalls; vendors read own; admins read all"
  on public.stalls for select
  using (approval_status = 'approved' or vendor_id = auth.uid() or public.current_user_role() = 'admin');

create policy "Vendors can register their own stall"
  on public.stalls for insert
  with check (vendor_id = auth.uid() and public.current_user_role() in ('vendor', 'admin'));

create policy "Vendors update own stall; admins update any stall"
  on public.stalls for update
  using (vendor_id = auth.uid() or public.current_user_role() = 'admin');

-- Menu items policies
create policy "Public reads menu items of approved stalls; owners and admins read all"
  on public.menu_items for select
  using (
    exists (
      select 1 from public.stalls s
      where s.id = stall_id
        and (s.approval_status = 'approved' or s.vendor_id = auth.uid() or public.current_user_role() = 'admin')
    )
  );

create policy "Vendors manage menu items of their own stall"
  on public.menu_items for all
  using (
    exists (
      select 1 from public.stalls s
      where s.id = stall_id and (s.vendor_id = auth.uid() or public.current_user_role() = 'admin')
    )
  );

-- Favourites policies
create policy "Customers manage their own favourites"
  on public.favourites for all
  using (user_id = auth.uid());

-- Orders policies
create policy "Customers, assigned vendors, assigned riders, and admins read relevant orders"
  on public.orders for select
  using (
    customer_id = auth.uid()
    or rider_id = auth.uid()
    or public.current_user_role() = 'admin'
    or exists (select 1 from public.stalls s where s.id = stall_id and s.vendor_id = auth.uid())
  );

create policy "Customers create their own orders"
  on public.orders for insert
  with check (customer_id = auth.uid());

create policy "Authorized roles update order lifecycle"
  on public.orders for update
  using (
    public.current_user_role() = 'admin'
    or rider_id = auth.uid()
    or exists (select 1 from public.stalls s where s.id = stall_id and s.vendor_id = auth.uid())
    or (customer_id = auth.uid() and status = 'placed')
  );

-- Order items policies
create policy "Order items follow parent order visibility"
  on public.order_items for select
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (
          o.customer_id = auth.uid()
          or o.rider_id = auth.uid()
          or public.current_user_role() = 'admin'
          or exists (select 1 from public.stalls s where s.id = o.stall_id and s.vendor_id = auth.uid())
        )
    )
  );

create policy "Customers insert items for their own orders"
  on public.order_items for insert
  with check (
    exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );

-- Reviews policies
create policy "Anyone can view reviews"
  on public.reviews for select
  using (true);

create policy "Customers can review their own delivered/completed orders"
  on public.reviews for insert
  with check (
    customer_id = auth.uid()
    and exists (
      select 1 from public.orders o
      where o.id = order_id
        and o.customer_id = auth.uid()
        and o.status in ('delivered', 'completed')
    )
  );

-- Complaints policies
create policy "Users read own complaints; admins read all"
  on public.complaints for select
  using (user_id = auth.uid() or public.current_user_role() = 'admin');

create policy "Authenticated users file complaints"
  on public.complaints for insert
  with check (user_id = auth.uid());

create policy "Admins resolve complaints"
  on public.complaints for update
  using (public.current_user_role() = 'admin');
