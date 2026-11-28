require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const Trip = require('./models/Trip');

const app = express();
const PORT = process.env.PORT || 5000;
const DATA_FILE = path.join(__dirname, 'data.json');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let useMongo = false;

const sampleTripData = {
  title: 'Goa Beach & Heritage Getaway',
  destination: 'Goa, India',
  startDate: '2026-12-10',
  endDate: '2026-12-12',
  totalBudget: 18000,
  activities: [
    { _id: 'act1', day: 1, title: 'Arrival & Calangute Beach Walk', category: 'Sightseeing', time: '10:00', cost: 500, notes: 'Morning beach breeze', completed: true },
    { _id: 'act2', day: 1, title: 'Beach Shack Seafood Lunch', category: 'Food', time: '13:30', cost: 1400, notes: 'Try Goan fish curry', completed: true },
    { _id: 'act3', day: 1, title: 'Resort Check-in (2 Nights)', category: 'Stay', time: '15:00', cost: 6500, notes: 'North Goa stay', completed: false },
    { _id: 'act4', day: 2, title: 'Fort Aguada & Chapora Fort', category: 'Sightseeing', time: '09:30', cost: 800, notes: 'Scooter rental + entry', completed: false },
    { _id: 'act5', day: 2, title: 'Anjuna Flea Market', category: 'Shopping', time: '17:00', cost: 2000, notes: 'Souvenirs & clothes', completed: false },
    { _id: 'act6', day: 3, title: 'Old Goa Churches & Return Train', category: 'Travel', time: '11:00', cost: 2500, notes: 'Basilica of Bom Jesus', completed: false }
  ],
  checklist: [
    { _id: 'chk1', item: 'Aadhaar / College ID Card', packed: true },
    { _id: 'chk2', item: 'Sunscreen & Sunglasses', packed: true },
    { _id: 'chk3', item: 'Power Bank & Chargers', packed: false },
    { _id: 'chk4', item: 'First-Aid & Motion Sickness Tablets', packed: false }
  ]
};

async function seedIfEmpty() {
  if (useMongo) {
    const count = await Trip.countDocuments();
    if (count === 0) {
      const { activities, checklist, ...rest } = sampleTripData;
      await Trip.create({
        ...rest,
        activities: activities.map(({ _id, ...a }) => a),
        checklist: checklist.map(({ _id, ...c }) => c)
      });
    }
  } else {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(
        DATA_FILE,
        JSON.stringify([{ _id: 'sample1', ...sampleTripData, createdAt: new Date().toISOString() }], null, 2)
      );
    }
  }
}

mongoose
  .connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 2500 })
  .then(async () => {
    useMongo = true;
    console.log('✅ Connected to MongoDB');
    await seedIfEmpty();
  })
  .catch(async () => {
    useMongo = false;
    console.log('⚠️ MongoDB not running — using local JSON storage (data.json)');
    await seedIfEmpty();
  });

const readLocalTrips = () => JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
const writeLocalTrips = (trips) => fs.writeFileSync(DATA_FILE, JSON.stringify(trips, null, 2));

app.get('/api/trips', async (req, res) => {
  try {
    if (useMongo) {
      const trips = await Trip.find().sort({ createdAt: -1 });
      return res.json(trips);
    }
    res.json(readLocalTrips());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/trips', async (req, res) => {
  try {
    const { title, destination, startDate, endDate, totalBudget } = req.body;
    if (!title || !destination || !startDate || !endDate || totalBudget === undefined) {
      return res.status(400).json({ error: 'All trip fields are required.' });
    }
    if (new Date(endDate) < new Date(startDate)) {
      return res.status(400).json({ error: 'End date cannot be before start date.' });
    }

    if (useMongo) {
      const newTrip = await Trip.create({
        title,
        destination,
        startDate,
        endDate,
        totalBudget: Number(totalBudget),
        activities: [],
        checklist: []
      });
      return res.status(201).json(newTrip);
    }

    const trips = readLocalTrips();
    const newTrip = {
      _id: Date.now().toString(),
      title,
      destination,
      startDate,
      endDate,
      totalBudget: Number(totalBudget),
      activities: [],
      checklist: [],
      createdAt: new Date().toISOString()
    };
    trips.unshift(newTrip);
    writeLocalTrips(trips);
    res.status(201).json(newTrip);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/trips/:id', async (req, res) => {
  try {
    const { title, destination, startDate, endDate, totalBudget } = req.body;
    if (new Date(endDate) < new Date(startDate)) {
      return res.status(400).json({ error: 'End date cannot be before start date.' });
    }

    if (useMongo) {
      const updated = await Trip.findByIdAndUpdate(
        req.params.id,
        { title, destination, startDate, endDate, totalBudget: Number(totalBudget) },
        { new: true }
      );
      return res.json(updated);
    }

    const trips = readLocalTrips();
    const idx = trips.findIndex((t) => t._id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Trip not found' });
    trips[idx] = { ...trips[idx], title, destination, startDate, endDate, totalBudget: Number(totalBudget) };
    writeLocalTrips(trips);
    res.json(trips[idx]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/trips/:id', async (req, res) => {
  try {
    if (useMongo) {
      await Trip.findByIdAndDelete(req.params.id);
      return res.json({ message: 'Trip deleted' });
    }
    const trips = readLocalTrips().filter((t) => t._id !== req.params.id);
    writeLocalTrips(trips);
    res.json({ message: 'Trip deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/trips/:id/activities', async (req, res) => {
  try {
    const { day, title, category, time, cost, notes } = req.body;
    if (!title || !day) return res.status(400).json({ error: 'Day and title are required.' });

    const activity = {
      _id: Date.now().toString(),
      day: Number(day),
      title,
      category: category || 'Sightseeing',
      time: time || '',
      cost: Number(cost) || 0,
      notes: notes || '',
      completed: false
    };

    if (useMongo) {
      const trip = await Trip.findById(req.params.id);
      if (!trip) return res.status(404).json({ error: 'Trip not found' });
      trip.activities.push(activity);
      await trip.save();
      return res.status(201).json(trip);
    }

    const trips = readLocalTrips();
    const trip = trips.find((t) => t._id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    trip.activities.push(activity);
    writeLocalTrips(trips);
    res.status(201).json(trip);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/trips/:id/activities/:activityId', async (req, res) => {
  try {
    if (useMongo) {
      const trip = await Trip.findById(req.params.id);
      if (!trip) return res.status(404).json({ error: 'Trip not found' });
      const act = trip.activities.id(req.params.activityId);
      if (!act) return res.status(404).json({ error: 'Activity not found' });
      Object.assign(act, req.body);
      await trip.save();
      return res.json(trip);
    }

    const trips = readLocalTrips();
    const trip = trips.find((t) => t._id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    const act = trip.activities.find((a) => a._id === req.params.activityId);
    if (!act) return res.status(404).json({ error: 'Activity not found' });
    Object.assign(act, req.body);
    writeLocalTrips(trips);
    res.json(trip);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/trips/:id/activities/:activityId', async (req, res) => {
  try {
    if (useMongo) {
      const trip = await Trip.findById(req.params.id);
      if (!trip) return res.status(404).json({ error: 'Trip not found' });
      trip.activities = trip.activities.filter((a) => a._id.toString() !== req.params.activityId);
      await trip.save();
      return res.json(trip);
    }

    const trips = readLocalTrips();
    const trip = trips.find((t) => t._id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    trip.activities = trip.activities.filter((a) => a._id !== req.params.activityId);
    writeLocalTrips(trips);
    res.json(trip);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/trips/:id/checklist', async (req, res) => {
  try {
    const { item } = req.body;
    if (!item) return res.status(400).json({ error: 'Checklist item is required.' });

    const newItem = { _id: Date.now().toString(), item, packed: false };

    if (useMongo) {
      const trip = await Trip.findById(req.params.id);
      if (!trip) return res.status(404).json({ error: 'Trip not found' });
      trip.checklist.push(newItem);
      await trip.save();
      return res.status(201).json(trip);
    }

    const trips = readLocalTrips();
    const trip = trips.find((t) => t._id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    if (!trip.checklist) trip.checklist = [];
    trip.checklist.push(newItem);
    writeLocalTrips(trips);
    res.status(201).json(trip);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/trips/:id/checklist/:itemId', async (req, res) => {
  try {
    if (useMongo) {
      const trip = await Trip.findById(req.params.id);
      if (!trip) return res.status(404).json({ error: 'Trip not found' });
      const chk = trip.checklist.id(req.params.itemId);
      if (chk) chk.packed = !chk.packed;
      await trip.save();
      return res.json(trip);
    }

    const trips = readLocalTrips();
    const trip = trips.find((t) => t._id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    const chk = (trip.checklist || []).find((c) => c._id === req.params.itemId);
    if (chk) chk.packed = !chk.packed;
    writeLocalTrips(trips);
    res.json(trip);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/trips/:id/checklist/:itemId', async (req, res) => {
  try {
    if (useMongo) {
      const trip = await Trip.findById(req.params.id);
      if (!trip) return res.status(404).json({ error: 'Trip not found' });
      trip.checklist = trip.checklist.filter((c) => c._id.toString() !== req.params.itemId);
      await trip.save();
      return res.json(trip);
    }

    const trips = readLocalTrips();
    const trip = trips.find((t) => t._id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    trip.checklist = (trip.checklist || []).filter((c) => c._id !== req.params.itemId);
    writeLocalTrips(trips);
    res.json(trip);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});