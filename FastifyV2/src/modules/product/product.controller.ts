import type { FastifyReply, FastifyRequest } from "fastify";
import type { ProductService } from "./product.service";
import type {
  CreateProductInput,
  UpdateProductInput,
  ProductIdParam,
  ListProductsQuery,
} from "./product.schema";

export class ProductController {
  constructor(private service: ProductService) {}

  async listProducts(
    request: FastifyRequest<{ Querystring: ListProductsQuery }>,
    reply: FastifyReply,
  ) {
    const { limit, offset } = request.query;
    const products = await this.service.listProducts(limit, offset);
    return reply.send(products);
  }

  async getProduct(request: FastifyRequest<{ Params: ProductIdParam }>, reply: FastifyReply) {
    const { id } = request.params;
    const product = await this.service.getProductById(id);
    return reply.send(product);
  }

  async createProduct(request: FastifyRequest<{ Body: CreateProductInput }>, reply: FastifyReply) {
    const product = await this.service.createProduct(request.body);
    return reply.status(201).send(product);
  }

  async updateProduct(
    request: FastifyRequest<{ Params: ProductIdParam; Body: UpdateProductInput }>,
    reply: FastifyReply,
  ) {
    const { id } = request.params;
    const product = await this.service.updateProduct(id, request.body);
    return reply.send(product);
  }

  async deleteProduct(request: FastifyRequest<{ Params: ProductIdParam }>, reply: FastifyReply) {
    const { id } = request.params;
    const result = await this.service.deleteProduct(id);
    return reply.status(200).send(result);
  }
}
