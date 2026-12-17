
export interface Book {
  id: number;
  title: string;
  author: string;
  year: number | null;
  isbn: string | null;
  description: string | null;
  external_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CatalogResponse {
  count: number;
  books: Book[];
}
