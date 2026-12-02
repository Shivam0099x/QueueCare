import { Schema, model } from 'mongoose';
const schema = new Schema({ text: { type: String, required: true }, category: { type: String, enum: ['general', 'pregnancy', 'child', 'follow_up', 'waiting', 'after_visit', 'breathing', 'what_to_expect'], required: true }, tags: { type: [String], required: true, default: [] }, language: { type: String, enum: ['en', 'hi', 'hinglish'], required: true, default: 'en' }, active: { type: Boolean, required: true, default: true }, sortWeight: { type: Number, required: true, default: 0 } }, { timestamps: true, collection: 'tips' });
schema.index({ active: 1, language: 1, category: 1, sortWeight: -1 });
export const Tip = model('Tip', schema);
