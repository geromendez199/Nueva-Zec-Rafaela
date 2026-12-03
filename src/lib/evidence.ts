import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { supabase } from './supabase';

export const EVIDENCE_BUCKET = 'infraction-evidence';

export type Coords = { lat: number; lng: number };

/** Saca la foto de evidencia (cámara; en web, el selector del navegador). null si cancela o no hay permiso. */
export async function takeEvidencePhoto(): Promise<string | null> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5, exif: false };
  if (Platform.OS === 'web') {
    const r = await ImagePicker.launchImageLibraryAsync(opts);
    return r.canceled ? null : r.assets[0].uri;
  }
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error('Habilitá el permiso de cámara para adjuntar la foto.');
  const r = await ImagePicker.launchCameraAsync(opts);
  return r.canceled ? null : r.assets[0].uri;
}

/** Ubicación actual; null si no hay permiso, GPS apagado o tarda más de 8 s. Nunca bloquea la infracción. */
export async function getCoords(): Promise<Coords | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((res) => setTimeout(() => res(null), 8000)),
    ]);
    const p = pos ?? (await Location.getLastKnownPositionAsync());
    return p ? { lat: p.coords.latitude, lng: p.coords.longitude } : null;
  } catch {
    return null;
  }
}

/** Sube la foto a la carpeta del usuario y devuelve la ruta que valida el servidor. */
export async function uploadEvidence(uri: string, uid: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  const type = blob.type === 'image/png' || blob.type === 'image/webp' ? blob.type : 'image/jpeg';
  const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${uid}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const { error } = await supabase.storage.from(EVIDENCE_BUCKET).upload(path, blob, { contentType: type });
  if (error) throw new Error('No se pudo subir la foto. Revisá la conexión.');
  return path;
}

export async function evidenceUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(EVIDENCE_BUCKET).createSignedUrl(path, 600);
  return error ? null : data.signedUrl;
}

export const mapsUrl = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;
