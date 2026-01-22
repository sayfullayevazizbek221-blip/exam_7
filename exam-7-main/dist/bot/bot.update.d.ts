import { Model } from 'mongoose';
import { ProductDocument } from './schemas/product.schema';
import { UserDocument } from './schemas/user.schema';
export declare class BotUpdate {
    private productModel;
    private userModel;
    private bot;
    constructor(productModel: Model<ProductDocument>, userModel: Model<UserDocument>);
    private productKeyboard;
}
