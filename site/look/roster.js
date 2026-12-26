// The students of the campus who are played by the computer, and its dogs and cats: names, branches and where each one lives. The game and the
// admin page both read this list, so they always agree. It follows from world.json alone.
window.NitaRoster = function (W) {
  'use strict'; const near = (a, b, c, d) => Math.hypot(a - c, b - d), pick = (r, l) => l[Math.floor(r() * l.length)];
  const random = NitaRoster.random;

  /* ---------- names: made up, from first and last names common on campus ---------- */
  const MEN = 'Aarav Rohan Arnab Debojit Kunal Sayan Abhishek Nikhil Rahul Subham Anirban Tanmoy Ritwik Sourav Vikram Karan Aditya Pranav Bishal Manish Deepak Akash Ayush Rajdeep Imran Biplab Joydeep Varun Harsh Suman Lalrin Ashish'.split(' ');
  const WOMEN = 'Ananya Riya Sneha Priya Ishita Moumita Tanisha Pooja Shreya Kavya Nandini Barsha Diya Megha Puja Sanjana Ankita Rupsa Trisha Aditi Swastika Neha Zoya Madhumita'.split(' ');
  const LAST = 'Das Debnath Roy Saha Sharma Kumar Singh Deb Nath Paul Sinha Gupta Reddy Ghosh Barman Chakma Jamatia Bora Verma Mishra Dutta Reang Biswas Sarkar Majumder Kalita Yadav Rao Tripura Mondal'.split(' ');
  const BRANCHES = ['CSE', 'CSE', 'CSE', 'ECE', 'ECE', 'EE', 'EE', 'ME', 'ME', 'CE', 'CE', 'EIE', 'PE', 'CHE', 'BIO', 'PHY', 'CHEM', 'MATH', 'MBA', 'PHD'];
  const DOGS = ['Bruno', 'Kalu', 'Sheru', 'Moti', 'Laddu', 'Biscuit', 'Tiger', 'Bhalu', 'Rocky', 'Jalebi'], CATS = ['Mini', 'Billu', 'Simba', 'Misti', 'Luna', 'Pumpkin', 'Momo', 'Rosogolla'];

  /* ---------- homes: every named place, and every other spot where the map has students sitting or standing ---------- */
  const EXTRA = [['Tree of NITA', 578, 75, 1186], ['ABV Indoor Hall', 1135, 76, 306], ['ABV Dome', 1216, 75, 343], ['ABV Stadium', 984, 73, 262], ['ABV Aquatic Centre', 1083, 76, 306], ['ABV Gym', 1118, 76, 347], ['RNT Ground', 1001, 82, 870]];
  const homes = [], left = new Map(), BUSY = { 'Knowledge Park': 14, 'Food court': 9, 'Central Library': 9, 'CSE Canteen': 7, 'ECE Canteen': 7, 'Tree of NITA': 6 };
  for (const p of [...W.places.slice(0, 31), ...EXTRA]) if (!homes.some((h) => h.name === p[0])) homes.push({ x: p[1], y: p[2], z: p[3], name: p[0], near: p[0], n: BUSY[p[0]] || 5, seats: [], named: true });
  // a class that sits together is a home of its own: the way from the door is often longer than a home is wide
  for (const p of W.people || []) {
    let h = null, d = p[7] ? 0 : 30; for (const q of homes) if (q.named) { const e = near(p[0], p[2], q.x, q.z) + Math.abs(p[1] - q.y) * 2; if (e < d) { d = e; h = q; } }
    if (!h) { const k = Math.floor(p[0] / 40) + ',' + Math.floor(p[2] / 40) + ',' + Math.round(p[1] / 7); h = left.get(k); if (!h) { h = { x: p[0], y: p[1], z: p[2], name: '', n: 0, seats: [] }; left.set(k, h); homes.push(h); } h.n++; }
    if (p[7]) h.seats.push(p);
  }
  for (let i = homes.length - 1; i >= 0; i--) if (!homes[i].named && homes[i].n < 4) homes.splice(i, 1);          // two or three people in a corner are no place of their own
  const used = new Set(); let id = 0;
  homes.forEach((h, i) => {
    h.i = i; h.who = []; h.pets = []; if (!h.named) { h.n = Math.min(5, 1 + Math.ceil(h.n / 9)); let d = 1e9; for (const q of homes) if (q.named && near(h.x, h.z, q.x, q.z) < d) { d = near(h.x, h.z, q.x, q.z); h.near = q.name; } }
    for (let j = 0; j < h.n; j++) { const r = random(++id * 7 + 13), woman = r() < 0.36; let name = ''; do name = pick(r, woman ? WOMEN : MEN) + ' ' + pick(r, LAST); while (used.has(name) || name.length > 16); used.add(name); h.who.push({ id, j, name, woman, dept: pick(r, BRANCHES) }); }
    const r = random(i * 31 + 5), n = h.named ? 1 + (r() < 0.6) : r() < 0.3 ? 1 : 0;
    for (let j = 0; j < n; j++) { const dog = r() < 0.6; h.pets.push({ id: ++id, j: j + 20, kind: dog ? 'dog' : 'cat', name: pick(r, dog ? DOGS : CATS), coat: Math.floor(r() * (dog ? 5 : 4)), collar: pick(r, [0xb8242c, 0x2a6fd6, 0x2f7d3b, 0xe9b43a]) }); }
  });
  return homes;
};
/** Numbers from 0 to 1 that are the same in every browser for the same seed. */
NitaRoster.random = (seed) => { let a = seed * 2654435761 | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
