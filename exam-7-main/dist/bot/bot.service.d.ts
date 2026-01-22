import { ProductDocument } from './schemas/product.schema';
import { Model } from 'mongoose';
export declare class BotService {
    private productModel;
    constructor(productModel: Model<ProductDocument>);
    createProduct(name: string, price: number, photo: string): Promise<any>;
    deleteProduct(id: string): Promise<any>;
    getAllProducts(): Promise<any>;
}
