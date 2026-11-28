let trips = [];
let selectedTripId = null;

const tripForm = document.getElementById('tripForm');
const activityForm = document.getElementById('activityForm');
const checklistForm = document.getElementById('checklistForm');
const topSearchInput = document.getElementById('topSearchInput');

async function fetchTrips() {
  const res = await fetch('/api/trips');
  trips = await res.json();

  if (!selectedTripId && trips.length > 0) {
    selectedTripId = trips[0]._id;
  }

  renderUpcomingTrip();
  renderAllTripsGrid();

  const activeTrip = trips.find((t) => t._id === selectedTripId) || trips[0];
  if (activeTrip) {
    selectedTripId = activeTrip._id;
    renderWorkspace(activeTrip);
  }
}

window.switchView = function (viewName) {
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  document.getElementById('view-dashboard').classList.toggle('hidden', viewName !== 'dashboard');
  document.getElementById('view-trips').classList.toggle('hidden', viewName !== 'trips');
  document.getElementById('view-profile').classList.toggle('hidden', viewName !== 'profile');

  if (viewName === 'budget') {
    document.getElementById('view-dashboard').classList.remove('hidden');
    document.getElementById('budgetSection')?.scrollIntoView({ behavior: 'smooth' });
  } else if (viewName === 'plan') {
    document.getElementById('view-dashboard').classList.remove('hidden');
    focusPlanForm();
  }
};

window.focusPlanForm = function () {
  document.getElementById('planFormCard')?.scrollIntoView({ behavior: 'smooth' });
  document.getElementById('tripDestination')?.focus();
};

window.quickFillDestination = function (destination, title, budget) {
  document.getElementById('tripDestination').value = destination;
  document.getElementById('tripTitle').value = title;
  document.getElementById('totalBudget').value = budget;

  const today = new Date();
  const start = new Date(today.getTime() + 5 * 86400000);
  const end = new Date(today.getTime() + 7 * 86400000);
  document.getElementById('startDate').value = start.toISOString().split('T')[0];
  document.getElementById('endDate').value = end.toISOString().split('T')[0];

  focusPlanForm();
};

window.toggleTravelTips = function () {
  document.getElementById('travelTipsBox')?.classList.toggle('hidden');
};

window.jumpToSelectedTrip = function () {
  document.getElementById('tripWorkspace')?.scrollIntoView({ behavior: 'smooth' });
};

function renderUpcomingTrip() {
  const box = document.getElementById('upcomingTripContent');
  const query = (topSearchInput?.value || '').toLowerCase();

  const matching = trips.filter(
    (t) =>
      t.title.toLowerCase().includes(query) ||
      t.destination.toLowerCase().includes(query)
  );
  const trip = matching[0] || trips[0];

  if (!trip) {
    box.innerHTML = '<p class="muted">No trips yet. Create your first trip on the right!</p>';
    return;
  }

  const startObj = new Date(trip.startDate);
  const diffDays = Math.ceil((startObj - new Date()) / 86400000);
  const badgeText = diffDays > 0 ? `In ${diffDays} Days` : diffDays === 0 ? 'Today' : 'Scheduled';

  const highlights = (trip.activities || []).slice(0, 3).map((a) => a.title);
  if (highlights.length === 0) {
    highlights.push('Add day-by-day activities below');
  }

  box.innerHTML = `
    <div class="trip-photo-box">
      <span class="days-pill">${badgeText}</span>
    </div>
    <p class="meta-line"><strong>📍 ${trip.destination}</strong> (${trip.title})</p>
    <p class="meta-line">📅 ${trip.startDate} → ${trip.endDate}</p>
    <p class="meta-line">👥 ${document.getElementById('travellersCount')?.value || '1'} Traveller(s) • ₹${Number(trip.totalBudget).toLocaleString()}</p>
    <p class="meta-line" style="margin-top: 8px;"><strong>📍 Trip Highlights:</strong></p>
    <ul class="highlights-list">
      ${highlights.map((h) => `<li>✓ ${h}</li>`).join('')}
    </ul>
    <button class="btn-blue full-btn" onclick="selectTrip('${trip._id}')">📄 View Itinerary →</button>
  `;
}

function renderAllTripsGrid() {
  const grid = document.getElementById('allTripsGrid');
  if (!grid) return;

  if (trips.length === 0) {
    grid.innerHTML = '<p class="muted">No saved trips found.</p>';
    return;
  }

  grid.innerHTML = trips
    .map(
      (trip) => `
      <div class="trip-card-item ${trip._id === selectedTripId ? 'active' : ''}" onclick="selectTrip('${trip._id}'); switchView('dashboard');">
        <h4>${trip.title}</h4>
        <p class="muted">📍 ${trip.destination}</p>
        <p class="muted">📅 ${trip.startDate} → ${trip.endDate}</p>
        <p style="margin-top:6px; font-weight:600;">Budget: ₹${Number(trip.totalBudget).toLocaleString()}</p>
      </div>
    `
    )
    .join('');
}

window.selectTrip = function (id) {
  selectedTripId = id;
  resetActivityForm();
  renderUpcomingTrip();
  renderAllTripsGrid();
  const trip = trips.find((t) => t._id === id);
  if (trip) {
    renderWorkspace(trip);
    jumpToSelectedTrip();
  }
};

function renderWorkspace(trip) {
  document.getElementById('wsTitle').textContent = trip.title;
  document.getElementById('wsMeta').textContent = `📍 ${trip.destination}  •  📅 ${trip.startDate} to ${trip.endDate}`;

  const spent = (trip.activities || []).reduce((sum, a) => sum + Number(a.cost || 0), 0);
  const remaining = Number(trip.totalBudget) - spent;

  document.getElementById('bPlanned').textContent = `₹${Number(trip.totalBudget).toLocaleString()}`;
  document.getElementById('bSpent').textContent = `₹${spent.toLocaleString()}`;
  document.getElementById('bRemaining').textContent = `₹${remaining.toLocaleString()}`;

  const pct = trip.totalBudget > 0 ? Math.min((spent / trip.totalBudget) * 100, 100) : 0;
  const fill = document.getElementById('bProgressFill');
  const alertEl = document.getElementById('bAlert');

  fill.style.width = `${pct}%`;
  if (remaining < 0) {
    fill.style.background = '#dc2626';
    alertEl.classList.remove('hidden');
  } else {
    fill.style.background = '#16a34a';
    alertEl.classList.add('hidden');
  }

  renderCategoryBreakdown(trip.activities || []);
  renderSchedule(trip);
  renderChecklist(trip);
}

function renderCategoryBreakdown(activities) {
  const box = document.getElementById('categoryBreakdown');
  const map = {};
  activities.forEach((a) => {
    const cat = a.category || 'Other';
    map[cat] = (map[cat] || 0) + Number(a.cost || 0);
  });

  const entries = Object.entries(map);
  if (entries.length === 0) {
    box.innerHTML = '<span class="muted">No category expenses logged yet.</span>';
    return;
  }

  box.innerHTML = entries
    .map(([cat, amt]) => `<div class="cat-chip"><strong>${cat}:</strong> ₹${amt.toLocaleString()}</div>`)
    .join('');
}

function renderSchedule(trip) {
  const box = document.getElementById('scheduleBox');
  const acts = trip.activities || [];

  if (acts.length === 0) {
    box.innerHTML = '<p class="muted">No activities added yet. Add Day 1 activities on the left!</p>';
    return;
  }

  const byDay = {};
  acts.forEach((a) => {
    if (!byDay[a.day]) byDay[a.day] = [];
    byDay[a.day].push(a);
  });

  const days = Object.keys(byDay).sort((a, b) => Number(a) - Number(b));

  box.innerHTML = days
    .map(
      (day) => `
      <div class="day-block">
        <div class="day-label">Day ${day}</div>
        ${byDay[day]
          .map(
            (a) => `
            <div class="act-row">
              <div class="act-left">
                <input type="checkbox" ${a.completed ? 'checked' : ''} onchange="toggleActivity('${a._id}', ${!a.completed})" />
                <div>
                  <strong class="${a.completed ? 'done' : ''}">${a.title}</strong>
                  <span class="cat-tag">${a.category}</span>
                  <div class="muted">
                    ${a.time ? `🕒 ${a.time} • ` : ''}💰 ₹${Number(a.cost || 0).toLocaleString()}
                    ${a.notes ? ` • 📝 ${a.notes}` : ''}
                  </div>
                </div>
              </div>
              <div class="btn-row no-print">
                <button class="btn-gray btn-sm" onclick="startEditActivity('${a._id}')">Edit</button>
                <button class="btn-red btn-sm" onclick="deleteActivity('${a._id}')">×</button>
              </div>
            </div>
          `
          )
          .join('')}
      </div>
    `
    )
    .join('');
}

function renderChecklist(trip) {
  const box = document.getElementById('checklistBox');
  const items = trip.checklist || [];

  if (items.length === 0) {
    box.innerHTML = '<p class="muted">No packing items yet.</p>';
    return;
  }

  box.innerHTML = items
    .map(
      (c) => `
      <div class="chk-row">
        <label>
          <input type="checkbox" ${c.packed ? 'checked' : ''} onchange="toggleChecklist('${c._id}')" />
          <span class="${c.packed ? 'done' : ''}">${c.item}</span>
        </label>
        <button class="btn-red btn-sm no-print" onclick="deleteChecklist('${c._id}')">×</button>
      </div>
    `
    )
    .join('');
}

// Trip CRUD
tripForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const editId = document.getElementById('editTripId').value;
  const payload = {
    title: document.getElementById('tripTitle').value.trim(),
    destination: document.getElementById('tripDestination').value.trim(),
    startDate: document.getElementById('startDate').value,
    endDate: document.getElementById('endDate').value,
    totalBudget: Number(document.getElementById('totalBudget').value)
  };

  const url = editId ? `/api/trips/${editId}` : '/api/trips';
  const method = editId ? 'PUT' : 'POST';

  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const err = await res.json();
    alert(err.error || 'Could not save trip');
    return;
  }

  const saved = await res.json();
  selectedTripId = saved._id;
  resetTripForm();
  await fetchTrips();
});

window.editCurrentTrip = function () {
  const trip = trips.find((t) => t._id === selectedTripId);
  if (!trip) return;

  document.getElementById('editTripId').value = trip._id;
  document.getElementById('tripTitle').value = trip.title;
  document.getElementById('tripDestination').value = trip.destination;
  document.getElementById('startDate').value = trip.startDate;
  document.getElementById('endDate').value = trip.endDate;
  document.getElementById('totalBudget').value = trip.totalBudget;

  document.getElementById('tripFormTitle').textContent = '✏️ Edit Trip';
  document.getElementById('tripSubmitBtn').textContent = 'Update Trip';
  document.getElementById('cancelEditTripBtn').classList.remove('hidden');
  switchView('dashboard');
  focusPlanForm();
};

document.getElementById('cancelEditTripBtn').addEventListener('click', resetTripForm);

function resetTripForm() {
  tripForm.reset();
  document.getElementById('editTripId').value = '';
  document.getElementById('tripFormTitle').textContent = '✈️ Plan a New Trip';
  document.getElementById('tripSubmitBtn').textContent = '➤ Create Trip';
  document.getElementById('cancelEditTripBtn').classList.add('hidden');
}

window.deleteCurrentTrip = async function () {
  if (!selectedTripId) return;
  await fetch(`/api/trips/${selectedTripId}`, { method: 'DELETE' });
  selectedTripId = null;
  await fetchTrips();
};

// Activity CRUD
activityForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!selectedTripId) return;

  const editActId = document.getElementById('editActId').value;
  const payload = {
    day: Number(document.getElementById('actDay').value),
    title: document.getElementById('actTitle').value.trim(),
    category: document.getElementById('actCategory').value,
    time: document.getElementById('actTime').value,
    cost: Number(document.getElementById('actCost').value) || 0,
    notes: document.getElementById('actNotes').value.trim()
  };

  const url = editActId
    ? `/api/trips/${selectedTripId}/activities/${editActId}`
    : `/api/trips/${selectedTripId}/activities`;
  const method = editActId ? 'PUT' : 'POST';

  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (res.ok) {
    resetActivityForm();
    await fetchTrips();
  }
});

window.startEditActivity = function (actId) {
  const trip = trips.find((t) => t._id === selectedTripId);
  const act = trip?.activities.find((a) => a._id === actId);
  if (!act) return;

  document.getElementById('editActId').value = act._id;
  document.getElementById('actDay').value = act.day;
  document.getElementById('actTitle').value = act.title;
  document.getElementById('actCategory').value = act.category;
  document.getElementById('actTime').value = act.time || '';
  document.getElementById('actCost').value = act.cost || 0;
  document.getElementById('actNotes').value = act.notes || '';

  document.getElementById('actHeading').textContent = '✏️ Edit Activity';
  document.getElementById('actSubmitBtn').textContent = 'Update Activity';
  document.getElementById('cancelEditActBtn').classList.remove('hidden');
};

document.getElementById('cancelEditActBtn').addEventListener('click', resetActivityForm);

function resetActivityForm() {
  activityForm.reset();
  document.getElementById('editActId').value = '';
  document.getElementById('actHeading').textContent = '➕ Add Day-by-Day Activity';
  document.getElementById('actSubmitBtn').textContent = '+ Add Activity';
  document.getElementById('cancelEditActBtn').classList.add('hidden');
}

window.toggleActivity = async function (actId, completed) {
  await fetch(`/api/trips/${selectedTripId}/activities/${actId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ completed })
  });
  await fetchTrips();
};

window.deleteActivity = async function (activityId) {
  await fetch(`/api/trips/${selectedTripId}/activities/${activityId}`, { method: 'DELETE' });
  await fetchTrips();
};

// Checklist CRUD
checklistForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!selectedTripId) return;
  const input = document.getElementById('checklistInput');
  const item = input.value.trim();
  if (!item) return;

  await fetch(`/api/trips/${selectedTripId}/checklist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item })
  });
  input.value = '';
  await fetchTrips();
});

window.toggleChecklist = async function (itemId) {
  await fetch(`/api/trips/${selectedTripId}/checklist/${itemId}`, { method: 'PUT' });
  await fetchTrips();
};

window.deleteChecklist = async function (itemId) {
  await fetch(`/api/trips/${selectedTripId}/checklist/${itemId}`, { method: 'DELETE' });
  await fetchTrips();
};

topSearchInput?.addEventListener('input', renderUpcomingTrip);
fetchTrips();
// Login & Session Handling
const authScreen = document.getElementById('authScreen');
const loginForm = document.getElementById('loginForm');

function applyLoggedInUser(user) {
  if (!user || !user.name) {
    authScreen?.classList.remove('hidden');
    return;
  }
  authScreen?.classList.add('hidden');
  const chip = document.querySelector('.user-chip span');
  const avatar = document.querySelector('.user-chip .avatar');
  if (chip) chip.textContent = `${user.name} ▾`;
  if (avatar) {
    const initials = user.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
    avatar.textContent = initials || 'U';
  }
}

loginForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('loginName').value.trim();
  const email = document.getElementById('loginEmail').value.trim();
  if (!name || !email) return;

  const user = { name, email };
  localStorage.setItem('tripPlannerUser', JSON.stringify(user));
  applyLoggedInUser(user);
});

window.logoutUser = function () {
  localStorage.removeItem('tripPlannerUser');
  loginForm?.reset();
  authScreen?.classList.remove('hidden');
};

// Check saved session on page load
const savedUser = JSON.parse(localStorage.getItem('tripPlannerUser') || 'null');
applyLoggedInUser(savedUser);
// Auto-attach scenery images to Upcoming Trip & Popular Destination cards
(function attachCardSceneryImages() {
  const upcomingBox = document.querySelector('.trip-photo-box');
  if (upcomingBox && !upcomingBox.querySelector('.card-bg-img')) {
    const img = document.createElement('img');
    img.src = 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=800&q=75';
    img.alt = 'Upcoming Trip';
    img.className = 'card-bg-img';
    img.onerror = function () {
      this.style.display = 'none';
    };
    upcomingBox.prepend(img);
  }

  const destPhotos = [
    { match: 'kodaikanal', url: 'https://images.unsplash.com/photo-1593693397690-362cb9666fc2?auto=format&fit=crop&w=600&q=70' },
    { match: 'goa', url: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=600&q=70' },
    { match: 'madurai', url: 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=600&q=70' },
    { match: 'munnar', url: 'https://images.unsplash.com/photo-1593693411515-c20261bcad6e?auto=format&fit=crop&w=600&q=70' }
  ];

  document.querySelectorAll('.dest-card').forEach((card) => {
    if (card.querySelector('.card-bg-img')) return;
    const text = card.textContent.toLowerCase();
    const found = destPhotos.find((d) => text.includes(d.match));
    if (!found) return;

    const img = document.createElement('img');
    img.src = found.url;
    img.alt = found.match;
    img.className = 'card-bg-img';
    img.onerror = function () {
      this.style.display = 'none';
    };
    card.prepend(img);
  });
})();