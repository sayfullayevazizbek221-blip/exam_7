import { Injectable } from '@nestjs/common';
import { Telegraf, Input } from 'telegraf';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { BOT_TOKEN, ADMIN_ID } from '../config/env';
import { Product, ProductDocument } from './schemas/product.schema';
import { User, UserDocument } from './schemas/user.schema';
import { Role } from './utils/roles.util';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class BotUpdate {
  private bot: Telegraf<any>;

  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {
    this.bot = new Telegraf(BOT_TOKEN);


    this.bot.start(async (ctx) => {
      const telegramId = ctx.from.id;
      const username = ctx.from.username || ctx.from.first_name;

      let user = await this.userModel.findOne({ telegramId });
      if (!user) {
        user = await this.userModel.create({
          telegramId,
          username,
          role: telegramId === ADMIN_ID ? Role.ADMIN : Role.CLIENT,
          cart: [],
        });
      }

      if (telegramId === ADMIN_ID && user.role !== Role.ADMIN) {
        user.role = Role.ADMIN;
        await user.save();
      }

      if (user.role === Role.ADMIN) {
        return ctx.reply(
          '👑 Панель администратора\n\n' +
          '📸 Добавление товара — отправь фото с подписью:\n' +
          'Название | Цена\n\n' +
          '✏️ Редактировать меню — управлять товарами',
          {
            reply_markup: {
              keyboard: [['✏️ Редактировать меню']],
              resize_keyboard: true,
              one_time_keyboard: false,
            },
          }
        );
      }

      return ctx.reply('📞 Отправьте номер телефона', {
        reply_markup: {
          keyboard: [[{ text: '📞 Отправить номер', request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      });
    });


    this.bot.on('contact', async (ctx) => {
      const user = await this.userModel.findOne({ telegramId: ctx.from.id });
      if (!user || user.role === Role.ADMIN) return;

      user.phone = ctx.message.contact.phone_number;
      await user.save();

      await ctx.reply('📍 Теперь отправьте геолокацию', {
        reply_markup: {
          keyboard: [[{ text: '📍 Отправить гео', request_location: true }]],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      });
    });


    this.bot.on('location', async (ctx) => {
      const user = await this.userModel.findOne({ telegramId: ctx.from.id });
      if (!user || user.role === Role.ADMIN) return;

      user.location = {
        lat: ctx.message.location.latitude,
        long: ctx.message.location.longitude,
      };
      await user.save();

      await ctx.reply('✅ Всё готово! Нажмите «Меню»', {
        reply_markup: {
          keyboard: [['Меню']],
          resize_keyboard: true,
        },
      });
    });


    this.bot.on('photo', async (ctx) => {
      const user = await this.userModel.findOne({ telegramId: ctx.from.id });
      if (!user || user.role !== Role.ADMIN) return;

      if (!ctx.message.caption) {
        return ctx.reply('❌ Формат: Название | Цена');
      }

      const [name, priceText] = ctx.message.caption.split('|');
      const price = Number(priceText?.trim());
      if (!name || isNaN(price)) {
        return ctx.reply('❌ Ошибка. Формат: Название | Цена');
      }

      const uploadDir = path.join(process.cwd(), 'uploads');
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

      const fileId = ctx.message.photo[ctx.message.photo.length - 1].file_id;
      const file = await ctx.telegram.getFile(fileId);

      const filePath = path.join(uploadDir, `${Date.now()}.jpg`);
      const fileUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`;

      const res = await fetch(fileUrl);
      const buffer = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(filePath, buffer);

      await this.productModel.create({
        name: name.trim(),
        price,
        photo: filePath,
      });

      await ctx.reply(`✅ Товар "${name.trim()}" добавлен`);
    });

    this.bot.hears('✏️ Редактировать меню', async (ctx) => {
      const user = await this.userModel.findOne({ telegramId: ctx.from.id });
      if (!user || user.role !== Role.ADMIN) return;

      const products = await this.productModel.find();
      if (products.length === 0) return ctx.reply('📦 Товаров пока нет');

      for (const p of products) {
        await ctx.replyWithPhoto(
          Input.fromLocalFile(p.photo),
          {
            caption: `${p.name}\n💰 ${p.price}`,
            reply_markup: {
              inline_keyboard: [[{ text: '🗑 Удалить товар', callback_data: `del_${p._id}` }]],
            },
          }
        );
      }
    });


    this.bot.hears('Меню', async (ctx) => {
      const user = await this.userModel.findOne({ telegramId: ctx.from.id });
      if (!user || user.role === Role.ADMIN) return;

      const products = await this.productModel.find();
      for (const p of products) {
        const item = user.cart.find(i => i.productId === String(p._id));
        const qty = item ? item.quantity : 0;

        await ctx.replyWithPhoto(
          Input.fromLocalFile(p.photo),
          {
            caption: `${p.name}\n💰 ${p.price}`,
            reply_markup: this.productKeyboard(String(p._id), qty),
          }
        );
      }
    });


    this.bot.action(/del_(.+)/, async (ctx) => {
      const user = await this.userModel.findOne({ telegramId: ctx.from.id });
      if (!user || user.role !== Role.ADMIN) return;

      await this.productModel.findByIdAndDelete(ctx.match[1]);
      await ctx.editMessageCaption('❌ Товар удалён');
    });


    this.bot.action(/add_(.+)/, async (ctx) => {
      const productId = ctx.match[1];
      const user = await this.userModel.findOne({ telegramId: ctx.from.id });
      if (!user || user.role === Role.ADMIN) return;

      const existing = user.cart.find(i => i.productId === productId);
      if (!existing) user.cart.push({ productId, quantity: 1 });
      await user.save();

      await ctx.editMessageReplyMarkup(this.productKeyboard(productId, 1));
      await ctx.answerCbQuery();
    });


    this.bot.action(/inc_(.+)/, async (ctx) => {
      const productId = ctx.match[1];
      const user = await this.userModel.findOne({ telegramId: ctx.from.id });
      if (!user || user.role === Role.ADMIN) return;

      const item = user.cart.find(i => i.productId === productId);
      if (!item) return;

      item.quantity++;
      await user.save();
      await ctx.editMessageReplyMarkup(this.productKeyboard(productId, item.quantity));
      await ctx.answerCbQuery();
    });


    this.bot.action(/dec_(.+)/, async (ctx) => {
      const productId = ctx.match[1];
      const user = await this.userModel.findOne({ telegramId: ctx.from.id });
      if (!user || user.role === Role.ADMIN) return;

      const item = user.cart.find(i => i.productId === productId);
      if (!item) return;

      item.quantity--;
      if (item.quantity <= 0) {
        user.cart = user.cart.filter(i => i.productId !== productId);
      }
      await user.save();

      await ctx.editMessageReplyMarkup(this.productKeyboard(productId, item?.quantity || 0));
      await ctx.answerCbQuery();
    });

    this.bot.action('checkout', async (ctx) => {
      const user = await this.userModel.findOne({ telegramId: ctx.from.id });
      if (!user || user.cart.length === 0) return;

      let text = '🧾 Заказ:\n\n';
      let total = 0;

      for (const item of user.cart) {
        const product = await this.productModel.findById(item.productId);
        if (!product) continue;

        const sum = product.price * item.quantity;
        total += sum;
        text += `${product.name} × ${item.quantity} = ${sum}\n`;
      }

      text += `\n💰 Итого: ${total}`;

      await ctx.reply(text, {
        reply_markup: {
          inline_keyboard: [[{ text: '💳 Оплатить', callback_data: 'pay' }]],
        },
      });

      await ctx.telegram.sendMessage(
        ADMIN_ID,
        `📦 Новый заказ\nОт: ${user.username}\nID: ${user.telegramId}\n\n${text}`
      );

      user.cart = [];
      await user.save();
      await ctx.answerCbQuery();
    });


    this.bot.action('pay', async (ctx) => {
      await ctx.reply('✅ Спасибо за заказ! Курьер с вами свяжется.');
      await ctx.answerCbQuery();
    });

    this.bot.launch();
  }

  private productKeyboard(productId: string, qty = 0) {
    if (qty > 0) {
      return {
        inline_keyboard: [
          [
            { text: '➖', callback_data: `dec_${productId}` },
            { text: `🛒 ${qty}`, callback_data: 'noop' },
            { text: '➕', callback_data: `inc_${productId}` },
          ],
          [{ text: '🛒 Оформить заказ', callback_data: 'checkout' }],
        ],
      };
    }

    return {
      inline_keyboard: [[{ text: '➕ В корзину', callback_data: `add_${productId}` }]],
    };
  }
}
