import { Document } from 'mongoose';
export type CartItemDocument = CartItem & Document;
export declare class CartItem {
    productId: string;
    quantity: number;
}
export declare const CartItemSchema: any;
