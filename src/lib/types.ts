export type Store = { id: number; name: string; address: string | null };

export type Price = {
  id: number;
  price: number;
  on_sale: boolean;
  original_price: number | null;
  sale_until: string | null;
  url: string | null;
  note: string | null;
  updated_at: string;
  stores: Store;
};

export type Product = {
  id: number;
  name: string;
  image_path: string | null;
  category_id: number | null;
  categories: { name: string } | null;
};

export type FormState = { error?: string } | undefined;
