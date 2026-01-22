import { Document } from 'mongoose';
export type ProductDocument = Product & Document;
export declare class Product {
    name: string;
    price: number;
    photo: string;
}
export declare const ProductSchema: any;
