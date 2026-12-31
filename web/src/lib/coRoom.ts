// Salas de coescritura: una por coguionista en el buzón. El autor escribe su versión; cada dispositivo del
// coguionista, sus propuestas. Todo va cerrado con la llave del enlace, que el buzón nunca ve.
import { body, call, go, mailbox, MAX, PAGE, random, url64 } from './mailbox';
import { fromBase64 } from './folderBridge';
import { openWithKey, sealWithKey } from './seal';

/** Lo que lleva el enlace del coguionista */
export interface CoLink {
  box: string;
  id: string;
  key: string;
  writer: string;
}
/** Lo que guarda el autor de cada sala */
export interface CoRoom extends CoLink {
  owner: string;
  name: string;
  url: string;
  at: number;
}
type Net = typeof fetch;

const safe = (url: string) => /^https:\/\/[^/?#\s@]+$/.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url);
export const makeCoUrl = (l: CoLink) => `${PAGE}#v2.${l.id}.${l.writer}.${url64(new TextEncoder().encode(l.box))}.${l.key}`;

export function parseCoLink(text: string): CoLink | null {
  const m = text.trim().match(/#v2\.([\w-]{22})\.([\w-]{43})\.([\w-]+)\.([\w-]{43})$/);
  if (!m) return null;
  try {
    const box = new TextDecoder().decode(fromBase64(m[3].replace(/-/g, '+').replace(/_/g, '/')));
    // La llave, de largo fijo, va al final: un enlace cortado no encaja
    return safe(box) ? { id: m[1], writer: m[2], key: m[4], box } : null;
  } catch {
    return null;
  }
}

async function seal(raw: string, key?: string) {
  const sealed = await sealWithKey(raw, key);
  if (sealed.bytes.length > MAX) throw new Error('too-big');
  return sealed;
}
async function open(r: Response, key: string): Promise<string> {
  const text = await openWithKey(new Uint8Array(await r.arrayBuffer()), key);
  if (text === null) throw new Error('bad-link');
  return text;
}

export async function openRoom(name: string, raw: string, box = mailbox(), net: Net = go): Promise<CoRoom> {
  const { bytes, key } = await seal(raw);
  const [id, owner, writer] = [random(16), random(32), random(32)];
  await call(net, `${box}/s/${id}`, { method: 'PUT', body: body(bytes), headers: { 'X-GS-Owner': owner, 'X-GS-Writer': writer } });
  const link = { box, id, key, writer };
  return { ...link, owner, name, url: makeCoUrl(link), at: Date.now() };
}
export async function putAuthor(room: CoRoom, raw: string, net: Net = go): Promise<void> {
  const { bytes } = await seal(raw, room.key);
  await call(net, `${room.box}/s/${room.id}`, { method: 'PUT', body: body(bytes), headers: { 'X-GS-Owner': room.owner } });
}
export const getAuthor = async (link: CoLink, net: Net = go): Promise<string> => open(await call(net, `${link.box}/s/${link.id}`), link.key);

export async function putProposals(link: CoLink, device: string, raw: string, net: Net = go): Promise<void> {
  const { bytes } = await seal(raw, link.key);
  await call(net, `${link.box}/s/${link.id}/c/${device}`, { method: 'PUT', body: body(bytes), headers: { 'X-GS-Writer': link.writer } });
}
/** Las propuestas de cada dispositivo del coguionista */
export async function getProposals(room: CoRoom, net: Net = go): Promise<string[]> {
  const headers = { 'X-GS-Owner': room.owner };
  const devices = (await (await call(net, `${room.box}/s/${room.id}/c`, { headers })).json()) as string[];
  return Promise.all(devices.map(async (d) => open(await call(net, `${room.box}/s/${room.id}/c/${d}`, { headers }), room.key)));
}
export async function closeRoom(room: CoRoom, net: Net = go): Promise<void> {
  await call(net, `${room.box}/s/${room.id}`, { method: 'DELETE', headers: { 'X-GS-Owner': room.owner } });
}

const DEVICE = 'guionstudio.device.v1';
/** Identifica este dispositivo ante la sala: sus propuestas no pisan las de otro dispositivo del mismo coguionista */
export function deviceId(): string {
  const known = localStorage.getItem(DEVICE);
  if (known && /^[\w-]{22}$/.test(known)) return known;
  const id = random(16);
  localStorage.setItem(DEVICE, id);
  return id;
}
