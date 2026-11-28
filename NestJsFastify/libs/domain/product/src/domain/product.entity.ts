export interface ProductProps {
  id: number;
  name: string;
  description: string | null;
  price: string;
  stock: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateProductRecord {
  name: string;
  description?: string;
  price: string;
  stock: number;
}

export interface UpdateProductRecord {
  name?: string;
  description?: string;
  price?: string;
  stock?: number;
}

export class Product {
  constructor(
    public readonly id: number,
    public readonly name: string,
    public readonly description: string | null,
    public readonly price: string,
    public readonly stock: number,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  static create(props: ProductProps): Product {
    return new Product(
      props.id,
      props.name,
      props.description,
      props.price,
      props.stock,
      props.createdAt,
      props.updatedAt,
    );
  }
}
