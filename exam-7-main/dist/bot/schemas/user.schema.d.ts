import { Document } from 'mongoose';
import { Role } from '../utils/roles.util';
export declare class User {
    telegramId: number;
    username: string;
    role: Role;
    phone?: string;
    location?: {
        lat: number;
        long: number;
    };
    cart: {
        productId: string;
        quantity: number;
    }[];
}
export type UserDocument = User & Document;
export declare const UserSchema: any;
