-- So giá: chạy file này trong Supabase Dashboard → SQL Editor

create table categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  created_at timestamptz not null default now()
);

create table stores (
  id bigint generated always as identity primary key,
  name text not null unique,
  address text,
  created_at timestamptz not null default now()
);

create table products (
  id bigint generated always as identity primary key,
  name text not null,
  image_path text,
  category_id bigint references categories (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table prices (
  id bigint generated always as identity primary key,
  product_id bigint not null references products (id) on delete cascade,
  store_id bigint not null references stores (id) on delete cascade,
  price integer not null check (price >= 0),          -- giá cuối (yên, đã có thuế)
  on_sale boolean not null default false,
  original_price integer check (original_price >= 0), -- giá gốc khi đang sale
  sale_until date,
  url text,
  note text,
  updated_at timestamptz not null default now(),
  unique (product_id, store_id)                       -- mỗi cửa hàng 1 giá / sản phẩm
);

create index prices_product_id_idx on prices (product_id);

-- Bật RLS và không tạo policy nào: chỉ server (secret key) mới đọc/ghi được.
alter table categories enable row level security;
alter table stores enable row level security;
alter table products enable row level security;
alter table prices enable row level security;

-- Bucket ảnh sản phẩm (public để hiển thị ảnh, chỉ server mới upload được)
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;
