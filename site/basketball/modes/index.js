// Every mode by id. createMode(id, world, opts) -> { id, s, bots, out, start, info, pre, post, hud, result, scene, locks, done }
import { ids, has, make, register } from './registry.js';
import { OneVOne } from './onevone.js';
import { Around, Buzzer, DunkLab, Practice, Shootout } from './solo.js';
import { registerAll as registerDuo } from './duo.js';
import { King, Midnight } from './midnight.js';

const use = (C) => (id, w, o) => new C(id, w, o);
for (const [id, C] of [['onevone', OneVOne], ['rivalry', OneVOne], ['free', Practice], ['training', Practice], ['shootout', Shootout], ['around', Around], ['buzzer', Buzzer], ['dunklab', DunkLab], ['king', King], ['midnight', Midnight]]) register(id, use(C));
export { ids, has, register };
export function createMode(id, world, opts) { return make(id, world, opts); }
registerDuo(register);
export const ready = Promise.resolve(true);
