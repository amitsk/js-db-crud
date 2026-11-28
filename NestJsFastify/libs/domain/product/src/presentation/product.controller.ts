import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { PaginationQueryDto } from "@nestjs-fastify-monolith/shared";
import { ProductService } from "../application/product.service";
import {
  CreateProductDto,
  UpdateProductDto,
  type ProductResponseDto,
  type ProductsListResponseDto,
} from "./product.dto";

@Controller("api/products")
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Get()
  async findAll(@Query() query: PaginationQueryDto): Promise<ProductsListResponseDto> {
    return await this.productService.findAll(query.limit, query.offset);
  }

  @Get(":id")
  async findById(@Param("id", ParseIntPipe) id: number): Promise<ProductResponseDto> {
    return await this.productService.findById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createProductDto: CreateProductDto): Promise<ProductResponseDto> {
    return await this.productService.create(createProductDto);
  }

  @Put(":id")
  async update(
    @Param("id", ParseIntPipe) id: number,
    @Body() updateProductDto: UpdateProductDto,
  ): Promise<ProductResponseDto> {
    return await this.productService.update(id, updateProductDto);
  }

  @Delete(":id")
  async delete(@Param("id", ParseIntPipe) id: number): Promise<{ message: string }> {
    return await this.productService.delete(id);
  }
}
