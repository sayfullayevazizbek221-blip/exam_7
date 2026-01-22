import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { Role } from '../utils/roles.util';

@Schema()
export class User {
  @Prop({ required: true, unique: true })
  telegramId: number;

  @Prop()
  username: string;

  @Prop({
    type: String,
    enum: Object.values(Role),
    default: Role.CLIENT,
  })
  role: Role;

  @Prop()
  phone?: string;

  @Prop({
    type: {
      lat: Number,
      long: Number,
    },
  })
  location?: {
    lat: number;
    long: number;
  };

  @Prop({
    type: [
      {
        productId: String,
        quantity: Number,
      },
    ],
    default: [],
  })
  cart: {
    productId: string;
    quantity: number;
  }[];
}

export type UserDocument = User & Document;
export const UserSchema = SchemaFactory.createForClass(User);
