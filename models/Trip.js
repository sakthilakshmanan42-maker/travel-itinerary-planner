const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
  day: { type: Number, required: true, min: 1 },
  title: { type: String, required: true, trim: true },
  category: {
    type: String,
    enum: ['Travel', 'Stay', 'Food', 'Sightseeing', 'Shopping', 'Other'],
    default: 'Sightseeing'
  },
  time: { type: String, default: '' },
  cost: { type: Number, default: 0, min: 0 },
  notes: { type: String, default: '' },
  completed: { type: Boolean, default: false }
});

const checklistItemSchema = new mongoose.Schema({
  item: { type: String, required: true, trim: true },
  packed: { type: Boolean, default: false }
});

const tripSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    destination: { type: String, required: true, trim: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    totalBudget: { type: Number, required: true, min: 0 },
    activities: [activitySchema],
    checklist: [checklistItemSchema]
  },
  { timestamps: true }
);

module.exports = mongoose.model('Trip', tripSchema);