import { Module } from '@nestjs/common';
import { BotModule } from './bot/bot.module';
import { MongooseModule } from '@nestjs/mongoose';
import { MONGO_URI } from './config/env';

@Module({
  imports: [MongooseModule.forRoot(MONGO_URI), BotModule],
})
export class AppModule {}
