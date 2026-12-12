import { NextResponse } from 'next/server';
import { formatDImage, typeDeFichier } from '@/lib/fichiers';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { supabaseServer } from '@/lib/supabase-server';

/** Le seau de la commission ACCOMPAGNANTS — jamais celui d'EMPLOI (`documents`). */
const SEAU = 'accompagnants';
/** Deux mégaoctets, comme les photos d'EMPLOI. */
const TAILLE_MAX_PHOTO = 2 * 1024 * 1024;

const refus = (statut: number, erreur: string) => NextResponse.json({ erreur }, { status: statut });

async function session() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { supabase, user } : null;
}

/**
 * Poser sa photo de frère dans la commission (0139), depuis Paramètres › Ma
 * photo. La session, le fichier (format lu dans les octets), le seau sous un
 * chemin fixé ici, puis la base, qui vérifie que la personne est un frère de
 * la commission. Si elle refuse, le fichier repart du seau.
 */
export async function POST(requete: Request) {
  try {
    const s = await session();
    if (!s) return refus(401, 'Session expirée. Reconnectez-vous.');

    const champs = await requete.formData().catch(() => null);
    const photo = champs?.get('photo');
    if (!(photo instanceof File) || photo.size === 0) return refus(400, 'Choisissez une photo.');
    if (photo.size > TAILLE_MAX_PHOTO) return refus(413, 'La photo dépasse 2 Mo.');

    const octets = new Uint8Array(await photo.arrayBuffer());
    const format = formatDImage(octets);
    if (format !== 'jpg' && format !== 'png' && format !== 'webp') {
      return refus(415, 'Cette photo n’est pas reconnue : JPEG, PNG ou WebP.');
    }

    // Le contrôle métier d'abord : seul un frère pose une photo. La liste des
    // connectés ne contient la personne elle-même que si elle en est un.
    const { data: connectes } = await s.supabase.rpc('accompagnants_freres_connectes');
    const estFrere = ((connectes ?? []) as { moi: boolean }[]).some((c) => c.moi);
    if (!estFrere) return refus(403, 'Seuls les frères de la commission posent une photo.');

    const chemin = `photos/${s.user.id}.${format}`;
    const seau = supabaseAdmin().storage.from(SEAU);
    const { error: refusDuSeau } = await seau.upload(chemin, octets, {
      contentType: typeDeFichier(chemin),
      upsert: true,
    });
    if (refusDuSeau) {
      console.error('[accompagnants/photo] dépôt refusé par le seau');
      return refus(502, 'Le dépôt a échoué. Réessayez.');
    }

    const { data: ancien, error } = await s.supabase.rpc('accompagnants_poser_ma_photo', { le_chemin: chemin });
    if (error) {
      await seau.remove([chemin]).catch(() => undefined);
      return refus(403, 'Seuls les frères de la commission posent une photo.');
    }
    if (typeof ancien === 'string' && ancien !== chemin) await seau.remove([ancien]).catch(() => undefined);
    return NextResponse.json({ ok: true, version: Date.now() });
  } catch (souci) {
    console.error('[accompagnants/photo] échec inattendu', souci);
    return refus(503, 'Le service est momentanément indisponible.');
  }
}

/** Retirer sa photo : les autres frères voient de nouveau ses initiales. */
export async function DELETE() {
  try {
    const s = await session();
    if (!s) return refus(401, 'Session expirée. Reconnectez-vous.');
    const { data: ancien, error } = await s.supabase.rpc('accompagnants_retirer_ma_photo');
    if (error) return refus(403, 'Accès refusé.');
    if (typeof ancien === 'string') {
      await supabaseAdmin()
        .storage.from(SEAU)
        .remove([ancien])
        .catch(() => undefined);
    }
    return NextResponse.json({ ok: true });
  } catch (souci) {
    console.error('[accompagnants/photo] retrait impossible', souci);
    return refus(503, 'Le service est momentanément indisponible.');
  }
}
